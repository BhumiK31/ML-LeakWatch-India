"""Scrape MGNREGA district-level Outlays & Outcomes (R7.1.2) via the public MIS portal.

Pulls one row per (state, district, fin_year) with the same canonical columns
as ``tests/fixtures/mgnrega.csv``:

    fin_year, state_name, district_name, Total_Exp, Total_Households_Worked

Source report: Outlays & Outcomes during Financial Year (R7.1.2). Each row
exposes Cumulative Expenditure (Rs. in Lakhs, all components) and Employment
Provided (Household). We use the "Total" expenditure column and the
"Employment Provided Household" column.

The portal gates report access with a math captcha (the answer is leaked in
a hidden `hfCaptcha` field), then requires a session-bound URL signature
("Digest") on every report URL. We solve both by driving the form via
Playwright, extracting the signed link from the menu page, and following it.

Usage:
    python -m tools.scrape_mgnrega --years 2024 --states ALL --out data/raw/mgnrega_pulled.csv
    python -m tools.scrape_mgnrega --years 2024 2023 --states GUJARAT KARNATAKA

The output CSV is appended to (header preserved) so the script is resumable;
run with --restart to overwrite. Logs progress per (state, year). Fully
respectful: one tab, sequential requests, ~1 second between pages.
"""

from __future__ import annotations

import argparse
import csv
import logging
import re
import sys
import time
from dataclasses import dataclass
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

logger = logging.getLogger("scrape_mgnrega")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

PORTAL = "https://mnregaweb4.dord.gov.in/netnregarep/MISreport4.aspx"
REPORT_LINK_TEXT = "Outlays & Outcomes"

CSV_HEADER = ["fin_year", "state_name", "district_name", "Total_Exp", "Total_Households_Worked"]

# Subset of the official state list (full list is dynamic — fetched at runtime).
ALL_STATES_DEFAULT = "ALL"


@dataclass
class Row:
    fin_year: int
    state_name: str
    district_name: str
    total_exp: float
    households_worked: int


def fy_label(fy_year: int) -> str:
    """Map our integer fin_year (FY-ending) to the portal's `YYYY-YYYY` label.
    fin_year=2024 → "2023-2024" (FY 2023-24, ending March 2024).
    """
    return f"{fy_year - 1}-{fy_year}"


def solve_captcha(page: Page) -> None:
    page.goto(PORTAL, wait_until="networkidle", timeout=30000)
    answer = page.evaluate(
        "document.getElementById('ContentPlaceHolder1_hfCaptcha').value"
    )
    page.fill("input[name='ctl00$ContentPlaceHolder1$txtCaptcha']", str(answer))
    with page.expect_navigation(wait_until="networkidle", timeout=30000):
        page.click("input[name='ctl00$ContentPlaceHolder1$btnLogin']")
    logger.info("Past captcha (answer=%s)", answer)


def list_states(page: Page) -> list[str]:
    opts = page.evaluate(
        "Array.from(document.querySelector(\"select[name='ctl00$ContentPlaceHolder1$ddl_States']\").options).map(o => o.text)"
    )
    return [o for o in opts if o not in ("---Select---", "ALL")]


def select_fy_and_state(page: Page, fy_year: int, state_name: str) -> None:
    label = fy_label(fy_year)
    try:
        with page.expect_navigation(wait_until="networkidle", timeout=20000):
            page.select_option(
                "select[name='ctl00$ContentPlaceHolder1$ddlfinyr']", label=label
            )
    except Exception:
        # Some configurations don't autopostback on FY change; that's OK.
        pass
    with page.expect_navigation(wait_until="networkidle", timeout=20000):
        page.select_option(
            "select[name='ctl00$ContentPlaceHolder1$ddl_States']", label=state_name
        )


def fetch_outlays_url(page: Page) -> str | None:
    return page.evaluate(
        f"() => {{ const a = Array.from(document.querySelectorAll('a')).find(x => x.innerText.trim() === {REPORT_LINK_TEXT!r}); return a ? a.href : null; }}"
    )


def parse_outlays_table(page: Page, fy_year: int, state_name: str) -> list[Row]:
    """Parse the R7.1.2 table.

    Layout: header rows then numbered district rows. We pick the table with
    the most rows containing a numeric S.No in the first cell and a district
    name in the second.
    """
    table = page.locator("table").filter(
        has=page.locator("th:has-text('District'), td:has-text('District')")
    ).first
    if table.count() == 0:
        # Fallback: pick the largest table.
        tables = page.locator("table").all()
        if not tables:
            return []
        table = max(tables, key=lambda t: t.locator("tr").count())

    raw = table.evaluate(
        "el => Array.from(el.querySelectorAll('tr')).map(tr => "
        "Array.from(tr.querySelectorAll('th,td')).map(c => c.innerText.trim()))"
    )

    rows: list[Row] = []
    for cells in raw:
        if not cells or len(cells) < 10:
            continue
        if not re.fullmatch(r"\d+", cells[0]):
            continue  # not a data row (header / phase totals)
        district = cells[1]
        if not district or district.lower() == "total":
            continue
        # The "Total" expenditure column is column index 8 (0-based) in the
        # observed layout: SNo, District, Unskilled-current, Unskilled-prevPL,
        # Material-current, Material-prevPL, Adm-current, Adm-prevPL, Total-current,
        # Total-prevPL, Total, Household, Persons, ...
        # The "Total" cumulative expenditure (current+prev) is at index 10,
        # then Employment Provided Household at index 11.
        try:
            total_exp = float(cells[10].replace(",", ""))
            hh = int(float(cells[11].replace(",", "")))
        except (ValueError, IndexError):
            continue
        rows.append(
            Row(
                fin_year=fy_year,
                state_name=state_name.upper(),
                district_name=district.upper(),
                total_exp=total_exp,
                households_worked=hh,
            )
        )
    return rows


def scrape_state_year(page: Page, fy_year: int, state_name: str) -> list[Row]:
    select_fy_and_state(page, fy_year, state_name)
    href = fetch_outlays_url(page)
    if not href:
        logger.warning("No Outlays link for %s %s", state_name, fy_year)
        return []
    logger.info("Fetching %s %s -> %s", state_name, fy_year, href[:140])
    new_page = page.context.new_page()
    try:
        new_page.goto(href, wait_until="networkidle", timeout=45000)
        rows = parse_outlays_table(new_page, fy_year, state_name)
        logger.info("  -> %d district rows", len(rows))
        return rows
    finally:
        new_page.close()


def write_rows(out_path: Path, rows: list[Row], header_already: bool) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    mode = "a" if header_already else "w"
    with out_path.open(mode, newline="") as f:
        w = csv.writer(f)
        if not header_already:
            w.writerow(CSV_HEADER)
        for r in rows:
            w.writerow(
                [r.fin_year, r.state_name, r.district_name, r.total_exp, r.households_worked]
            )


def dedupe_output(out_path: Path) -> int:
    """Drop duplicate (state, district, year) rows after a possibly-resumed run.

    Append-mode scrapes accumulate duplicates if the same (state, year) is
    pulled in two separate invocations. Final pass dedupes by composite key
    keeping the last write (which is the most recent scrape).
    """
    if not out_path.exists():
        return 0
    import pandas as pd

    df = pd.read_csv(out_path)
    n_before = len(df)
    df = df.drop_duplicates(
        subset=["state_name", "district_name", "fin_year"], keep="last"
    )
    n_after = len(df)
    if n_before != n_after:
        df.to_csv(out_path, index=False)
        logger.info("Deduped output: %d -> %d rows", n_before, n_after)
    return n_after


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--years", nargs="+", type=int, required=True,
        help="fin_year integers under FY-ending convention (e.g., 2024 = FY 2023-24)",
    )
    parser.add_argument(
        "--states", nargs="+", default=[ALL_STATES_DEFAULT],
        help="State names matching portal labels, or ALL for every state",
    )
    parser.add_argument(
        "--out", default="data/raw/mgnrega_pulled.csv",
        help="Output CSV path (relative to repo root)",
    )
    parser.add_argument("--restart", action="store_true", help="Overwrite output file")
    parser.add_argument("--headed", action="store_true", help="Show browser (for debug)")
    parser.add_argument("--delay", type=float, default=1.0, help="Delay between requests (s)")
    args = parser.parse_args()

    out_path = Path(args.out)
    if args.restart and out_path.exists():
        out_path.unlink()
    header_present = out_path.exists()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not args.headed)
        ctx = browser.new_context(viewport={"width": 1400, "height": 900})
        page = ctx.new_page()
        try:
            solve_captcha(page)
            states = args.states
            if states == [ALL_STATES_DEFAULT]:
                states = list_states(page)
                logger.info("Discovered %d states: %s", len(states), states)

            for fy_year in args.years:
                for state in states:
                    try:
                        rows = scrape_state_year(page, fy_year, state)
                        if rows:
                            write_rows(out_path, rows, header_already=header_present)
                            header_present = True
                        time.sleep(args.delay)
                    except Exception as exc:
                        logger.error("FAILED %s %s: %s", state, fy_year, exc)
        finally:
            browser.close()

    n = dedupe_output(out_path)
    logger.info("Done. Output: %s (%d unique rows)", out_path, n)
    return 0


if __name__ == "__main__":
    sys.exit(main())
