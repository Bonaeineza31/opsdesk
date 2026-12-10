import pytest
import requests

from conftest import (
    ADMIN_EMAIL,
    ADMIN_PASS,
    EMPLOYEE_EMAIL,
    EMPLOYEE_PASS,
    SUPPORT_EMAIL,
    SUPPORT_PASS,
    auth_headers,
    create_ticket,
    login_user,
)

pytestmark = pytest.mark.challenge6


def test_dashboard_access_control(base_url):
    assert requests.get(f"{base_url}/api/dashboard/summary", timeout=10).status_code == 401

    emp = login_user(base_url, EMPLOYEE_EMAIL, EMPLOYEE_PASS)
    assert (
        requests.get(
            f"{base_url}/api/dashboard/summary",
            headers=auth_headers(emp["token"]),
            timeout=10,
        ).status_code
        == 403
    )

    support = login_user(base_url, SUPPORT_EMAIL, SUPPORT_PASS)
    assert (
        requests.get(
            f"{base_url}/api/dashboard/summary",
            headers=auth_headers(support["token"]),
            timeout=10,
        ).status_code
        == 200
    )


def test_dashboard_summary_accuracy(base_url):
    admin = login_user(base_url, ADMIN_EMAIL, ADMIN_PASS)
    a_headers = auth_headers(admin["token"])

    before_resp = requests.get(f"{base_url}/api/dashboard/summary", headers=a_headers, timeout=10)
    assert before_resp.status_code == 200
    before = before_resp.json()

    for key in (
        "total_tickets",
        "unresolved_tickets",
        "resolved_tickets",
        "by_status",
        "by_priority",
        "by_department",
    ):
        assert key in before, f"Missing '{key}' in dashboard summary"

    for status_key in ("open", "in_progress", "resolved", "closed"):
        assert status_key in before["by_status"]
    for prio_key in ("low", "medium", "high", "critical"):
        assert prio_key in before["by_priority"]

    assert before["total_tickets"] == before["unresolved_tickets"] + before["resolved_tickets"]
    assert (
        before["unresolved_tickets"]
        == before["by_status"]["open"] + before["by_status"]["in_progress"]
    )
    assert (
        before["resolved_tickets"]
        == before["by_status"]["resolved"] + before["by_status"]["closed"]
    )
    assert sum(before["by_priority"].values()) == before["total_tickets"]
    assert sum(before["by_department"].values()) == before["total_tickets"]

    t1 = create_ticket(base_url, admin["token"], department="IT", priority="high")
    t2 = create_ticket(base_url, admin["token"], department="Fleet", priority="low")

    requests.patch(
        f"{base_url}/api/tickets/{t1['id']}",
        headers=a_headers,
        json={"status": "in_progress"},
        timeout=10,
    )
    requests.patch(
        f"{base_url}/api/tickets/{t2['id']}",
        headers=a_headers,
        json={"status": "resolved"},
        timeout=10,
    )

    after_resp = requests.get(f"{base_url}/api/dashboard/summary", headers=a_headers, timeout=10)
    assert after_resp.status_code == 200
    after = after_resp.json()

    assert after["total_tickets"] == before["total_tickets"] + 2
    assert after["unresolved_tickets"] == before["unresolved_tickets"] + 1
    assert after["resolved_tickets"] == before["resolved_tickets"] + 1
    assert after["by_status"]["in_progress"] == before["by_status"]["in_progress"] + 1
    assert after["by_status"]["resolved"] == before["by_status"]["resolved"] + 1
    assert after["by_priority"]["high"] == before["by_priority"]["high"] + 1
    assert after["by_priority"]["low"] == before["by_priority"]["low"] + 1
    assert after["by_department"].get("IT", 0) == before["by_department"].get("IT", 0) + 1
    assert after["by_department"].get("Fleet", 0) == before["by_department"].get("Fleet", 0) + 1

    del_resp = requests.delete(f"{base_url}/api/tickets/{t2['id']}", headers=a_headers, timeout=10)
    assert del_resp.status_code in (200, 204)

    final_resp = requests.get(f"{base_url}/api/dashboard/summary", headers=a_headers, timeout=10)
    assert final_resp.status_code == 200
    final = final_resp.json()
    assert final["total_tickets"] == after["total_tickets"] - 1
    assert final["resolved_tickets"] == after["resolved_tickets"] - 1

