import uuid

import pytest
import requests

from conftest import (
    EMPLOYEE_EMAIL,
    EMPLOYEE_PASS,
    auth_headers,
    login_user,
)

pytestmark = pytest.mark.challenge3


def test_create_ticket_requires_auth(base_url):
    resp = requests.post(
        f"{base_url}/api/tickets",
        json={
            "title": "Unauthenticated ticket",
            "description": "Should be rejected",
            "department": "IT",
            "priority": "low",
        },
        timeout=10,
    )
    assert resp.status_code == 401


def test_create_ticket_success(base_url):
    login_data = login_user(base_url, EMPLOYEE_EMAIL, EMPLOYEE_PASS)
    token = login_data["token"]
    user_id = login_data["user"]["id"]
    title = f"Validator sync issue {uuid.uuid4().hex[:8]}"

    resp = requests.post(
        f"{base_url}/api/tickets",
        headers=auth_headers(token),
        json={
            "title": title,
            "description": "Bus terminal validator stops responding after reboot.",
            "department": "Fleet",
            "priority": "high",
        },
        timeout=10,
    )
    assert resp.status_code == 201, f"Expected 201, got {resp.status_code}: {resp.text}"
    ticket = resp.json().get("ticket", {})
    assert ticket.get("id") is not None
    assert ticket.get("title") == title
    assert ticket.get("department") == "Fleet"
    assert ticket.get("priority") == "high"
    assert ticket.get("status") == "open"
    assert ticket.get("created_by") == user_id
    assert ticket.get("assigned_to") is None


@pytest.mark.parametrize(
    "payload",
    [
        {"title": "", "description": "Valid desc", "department": "IT", "priority": "low"},
        {"title": "Valid title", "description": "   ", "department": "IT", "priority": "low"},
        {"title": "Valid title", "description": "Valid desc", "department": "IT", "priority": "urgent"},
        {"title": "Valid title", "description": "Valid desc", "department": "InvalidDept", "priority": "low"},
        {"description": "Missing title", "department": "IT", "priority": "medium"},
    ],
)
def test_create_ticket_validation(base_url, payload):
    login_data = login_user(base_url, EMPLOYEE_EMAIL, EMPLOYEE_PASS)
    resp = requests.post(
        f"{base_url}/api/tickets",
        headers=auth_headers(login_data["token"]),
        json=payload,
        timeout=10,
    )
    assert resp.status_code in (400, 422), f"Expected 400/422 for {payload}, got {resp.status_code}"

