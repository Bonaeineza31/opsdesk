import uuid

import pytest
import requests

from conftest import (
    ADMIN_EMAIL,
    ADMIN_PASS,
    SUPPORT_EMAIL,
    SUPPORT_PASS,
    auth_headers,
    create_ticket,
    login_user,
    register_employee,
)

pytestmark = pytest.mark.challenge5


def test_self_registration_cannot_escalate_role(base_url):
    email = f"esc_{uuid.uuid4().hex[:10]}@acmobility.test"
    resp = requests.post(
        f"{base_url}/api/auth/register",
        json={
            "name": "Escalation Attempt",
            "email": email,
            "password": "Password123!",
            "department": "IT",
            "role": "admin",
        },
        timeout=10,
    )
    if resp.status_code in (400, 403, 422):
        return
    assert resp.status_code == 201
    assert resp.json()["user"]["role"] == "employee"
    login_data = login_user(base_url, email, "Password123!")
    assert login_data["user"]["role"] == "employee"


def test_employee_only_sees_own_tickets(base_url):
    emp_a, token_a = register_employee(base_url, name="Emp A")
    emp_b, token_b = register_employee(base_url, name="Emp B")

    t_a = create_ticket(base_url, token_a, title=f"EmpA ticket {uuid.uuid4().hex[:6]}")
    t_b = create_ticket(base_url, token_b, title=f"EmpB ticket {uuid.uuid4().hex[:6]}")

    list_a = requests.get(f"{base_url}/api/tickets", headers=auth_headers(token_a), timeout=10)
    assert list_a.status_code == 200
    ids_a = {t["id"] for t in list_a.json().get("tickets", [])}
    assert t_a["id"] in ids_a
    assert t_b["id"] not in ids_a

    read_other = requests.get(
        f"{base_url}/api/tickets/{t_b['id']}",
        headers=auth_headers(token_a),
        timeout=10,
    )
    assert read_other.status_code == 403


def test_employee_forbidden_from_staff_and_admin_actions(base_url):
    emp, emp_token = register_employee(base_url, name="Restricted Emp")
    support = login_user(base_url, SUPPORT_EMAIL, SUPPORT_PASS)
    ticket = create_ticket(base_url, emp_token)

    assert (
        requests.patch(
            f"{base_url}/api/tickets/{ticket['id']}/assign",
            headers=auth_headers(emp_token),
            json={"assigned_to": support["user"]["id"]},
            timeout=10,
        ).status_code
        == 403
    )

    assert (
        requests.patch(
            f"{base_url}/api/tickets/{ticket['id']}",
            headers=auth_headers(emp_token),
            json={"status": "resolved"},
            timeout=10,
        ).status_code
        == 403
    )

    assert (
        requests.delete(
            f"{base_url}/api/tickets/{ticket['id']}",
            headers=auth_headers(emp_token),
            timeout=10,
        ).status_code
        == 403
    )

    assert (
        requests.get(
            f"{base_url}/api/users",
            headers=auth_headers(emp_token),
            timeout=10,
        ).status_code
        == 403
    )

    assert (
        requests.patch(
            f"{base_url}/api/users/{emp['id']}/role",
            headers=auth_headers(emp_token),
            json={"role": "admin"},
            timeout=10,
        ).status_code
        == 403
    )


def test_support_staff_permissions(base_url):
    _, emp_token = register_employee(base_url, name="Ticket Owner")
    emp_ticket = create_ticket(base_url, emp_token)
    support = login_user(base_url, SUPPORT_EMAIL, SUPPORT_PASS)
    s_headers = auth_headers(support["token"])

    users_resp = requests.get(f"{base_url}/api/users", headers=s_headers, timeout=10)
    assert users_resp.status_code == 200
    assert len(users_resp.json().get("users", [])) >= 3

    all_tickets = requests.get(f"{base_url}/api/tickets", headers=s_headers, timeout=10)
    assert all_tickets.status_code == 200
    assert any(t["id"] == emp_ticket["id"] for t in all_tickets.json().get("tickets", []))

    assert (
        requests.patch(
            f"{base_url}/api/tickets/{emp_ticket['id']}/assign",
            headers=s_headers,
            json={"assigned_to": support["user"]["id"]},
            timeout=10,
        ).status_code
        == 200
    )

    assert (
        requests.patch(
            f"{base_url}/api/tickets/{emp_ticket['id']}",
            headers=s_headers,
            json={"status": "in_progress"},
            timeout=10,
        ).status_code
        == 200
    )

    assert (
        requests.delete(
            f"{base_url}/api/tickets/{emp_ticket['id']}",
            headers=s_headers,
            timeout=10,
        ).status_code
        == 403
    )

    assert (
        requests.patch(
            f"{base_url}/api/users/{support['user']['id']}/role",
            headers=s_headers,
            json={"role": "admin"},
            timeout=10,
        ).status_code
        == 403
    )


def test_admin_can_promote_user_and_delete_ticket(base_url):
    target_user, _ = register_employee(base_url, name="Promoted Staff")
    admin = login_user(base_url, ADMIN_EMAIL, ADMIN_PASS)
    a_headers = auth_headers(admin["token"])

    promote = requests.patch(
        f"{base_url}/api/users/{target_user['id']}/role",
        headers=a_headers,
        json={"role": "support_staff"},
        timeout=10,
    )
    assert promote.status_code == 200
    assert promote.json()["user"]["role"] == "support_staff"

    ticket = create_ticket(base_url, admin["token"])
    delete_resp = requests.delete(
        f"{base_url}/api/tickets/{ticket['id']}",
        headers=a_headers,
        timeout=10,
    )
    assert delete_resp.status_code in (200, 204)

