import uuid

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

pytestmark = pytest.mark.challenge4


def test_list_and_filter_tickets(base_url):
    admin = login_user(base_url, ADMIN_EMAIL, ADMIN_PASS)
    admin_headers = auth_headers(admin["token"])

    fleet_title = f"Fleet GPS alert {uuid.uuid4().hex[:8]}"
    hr_title = f"HR laptop keyboard {uuid.uuid4().hex[:8]}"

    t_fleet = create_ticket(
        base_url,
        admin["token"],
        title=fleet_title,
        department="Fleet",
        priority="critical",
    )
    t_hr = create_ticket(
        base_url,
        admin["token"],
        title=hr_title,
        department="HR",
        priority="low",
    )

    all_resp = requests.get(f"{base_url}/api/tickets", headers=admin_headers, timeout=10)
    assert all_resp.status_code == 200
    all_ids = {t["id"] for t in all_resp.json().get("tickets", [])}
    assert t_fleet["id"] in all_ids and t_hr["id"] in all_ids

    dept_resp = requests.get(
        f"{base_url}/api/tickets",
        params={"department": "Fleet"},
        headers=admin_headers,
        timeout=10,
    )
    assert dept_resp.status_code == 200
    dept_tickets = dept_resp.json().get("tickets", [])
    assert all(t["department"] == "Fleet" for t in dept_tickets)
    assert any(t["id"] == t_fleet["id"] for t in dept_tickets)

    prio_resp = requests.get(
        f"{base_url}/api/tickets",
        params={"priority": "critical"},
        headers=admin_headers,
        timeout=10,
    )
    assert prio_resp.status_code == 200
    prio_tickets = prio_resp.json().get("tickets", [])
    assert all(t["priority"] == "critical" for t in prio_tickets)
    assert any(t["id"] == t_fleet["id"] for t in prio_tickets)


def test_get_ticket_by_id_and_not_found(base_url):
    admin = login_user(base_url, ADMIN_EMAIL, ADMIN_PASS)
    created = create_ticket(base_url, admin["token"])

    resp = requests.get(
        f"{base_url}/api/tickets/{created['id']}",
        headers=auth_headers(admin["token"]),
        timeout=10,
    )
    assert resp.status_code == 200
    assert resp.json()["ticket"]["id"] == created["id"]

    not_found = requests.get(
        f"{base_url}/api/tickets/99999999",
        headers=auth_headers(admin["token"]),
        timeout=10,
    )
    assert not_found.status_code == 404


def test_update_ticket_status_and_validation(base_url):
    support = login_user(base_url, SUPPORT_EMAIL, SUPPORT_PASS)
    created = create_ticket(base_url, support["token"], priority="low")

    for next_status in ("in_progress", "resolved", "closed"):
        upd = requests.patch(
            f"{base_url}/api/tickets/{created['id']}",
            headers=auth_headers(support["token"]),
            json={"status": next_status, "priority": "high"},
            timeout=10,
        )
        assert upd.status_code == 200, f"Failed status update to {next_status}: {upd.text}"
        ticket = upd.json()["ticket"]
        assert ticket["status"] == next_status
        assert ticket["priority"] == "high"

    bad_status = requests.patch(
        f"{base_url}/api/tickets/{created['id']}",
        headers=auth_headers(support["token"]),
        json={"status": "not_a_real_status"},
        timeout=10,
    )
    assert bad_status.status_code in (400, 422)


def test_assign_ticket_to_support_staff(base_url):
    admin = login_user(base_url, ADMIN_EMAIL, ADMIN_PASS)
    support = login_user(base_url, SUPPORT_EMAIL, SUPPORT_PASS)
    employee = login_user(base_url, EMPLOYEE_EMAIL, EMPLOYEE_PASS)

    created = create_ticket(base_url, employee["token"])

    assign_resp = requests.patch(
        f"{base_url}/api/tickets/{created['id']}/assign",
        headers=auth_headers(admin["token"]),
        json={"assigned_to": support["user"]["id"]},
        timeout=10,
    )
    assert assign_resp.status_code == 200, f"Assign failed: {assign_resp.text}"
    assert assign_resp.json()["ticket"]["assigned_to"] == support["user"]["id"]

    bad_assignee = requests.patch(
        f"{base_url}/api/tickets/{created['id']}/assign",
        headers=auth_headers(admin["token"]),
        json={"assigned_to": employee["user"]["id"]},
        timeout=10,
    )
    assert bad_assignee.status_code in (400, 422)


def test_delete_ticket(base_url):
    admin = login_user(base_url, ADMIN_EMAIL, ADMIN_PASS)
    created = create_ticket(base_url, admin["token"])

    del_resp = requests.delete(
        f"{base_url}/api/tickets/{created['id']}",
        headers=auth_headers(admin["token"]),
        timeout=10,
    )
    assert del_resp.status_code in (200, 204)

    after = requests.get(
        f"{base_url}/api/tickets/{created['id']}",
        headers=auth_headers(admin["token"]),
        timeout=10,
    )
    assert after.status_code == 404

