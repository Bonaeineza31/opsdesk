"""Generate a Markdown challenge scorecard from pytest JUnit XML output."""

import os
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

CHALLENGE_NAMES = {
    "01": "Project Setup & Health",
    "02": "User Authentication",
    "03": "Ticket Creation & Validation",
    "04": "Ticket Management",
    "05": "Role-Based Access Control",
    "06": "Dashboard Summary",
    "07": "Deployment Readiness",
}


def build_scorecard(xml_path: Path) -> str:
    tree = ET.parse(xml_path)
    root = tree.getroot()

    stats = {k: {"passed": 0, "failed": 0, "skipped": 0} for k in CHALLENGE_NAMES}
    for tc in root.iter("testcase"):
        mod = (tc.attrib.get("classname") or "").split(".")[-1]
        if mod not in stats:
            continue
        if tc.find("failure") is not None or tc.find("error") is not None:
            stats[mod]["failed"] += 1
        elif tc.find("skipped") is not None:
            stats[mod]["skipped"] += 1
        else:
            stats[mod]["passed"] += 1

    lines = [
        "## OpsDesk Automated Challenge Scorecard",
        "",
        "| Challenge | Area | Passed | Failed | Locked/Skipped | Status |",
        "| :--- | :--- | :---: | :---: | :---: | :--- |",
    ]
    total_passed = 0
    total_active = 0

    for code, name in CHALLENGE_NAMES.items():
        s = stats[code]
        active_count = s["passed"] + s["failed"]
        total_passed += s["passed"]
        total_active += active_count

        if active_count == 0 and s["skipped"] > 0:
            status = "Locked"
        elif s["failed"] > 0:
            status = "FAILED"
        elif s["passed"] > 0:
            status = "PASSED"
        else:
            status = "Not Run"

        lines.append(
            f"| `{code}` | {name} | {s['passed']} | {s['failed']} | {s['skipped']} | {status} |"
        )

    pct = round((total_passed / total_active) * 100) if total_active else 0
    lines.extend(["", f"**Active Checks Passed:** `{total_passed}/{total_active}` ({pct}%)"])
    return "\n".join(lines) + "\n"


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: scorecard.py <junit-xml-path>", file=sys.stderr)
        return 1
    xml_path = Path(sys.argv[1])
    if not xml_path.exists():
        print(f"JUnit XML not found: {xml_path}", file=sys.stderr)
        return 1

    md = build_scorecard(xml_path)
    print(md)

    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as fh:
            fh.write(md)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
