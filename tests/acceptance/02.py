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
    login_user,
)

pytestmark = pytest.mark.challenge2


def _assert_no_password_leaked(user_obj: dict):
    assert "password" not in user_obj, "User payload must never expose 'password'"
    assert "password_hash" not in user_obj, "User payload must never expose 'password_hash'"


def test_seeded_accounts_login(base_url):
    expected = [
        (ADMIN_EMAIL, ADMIN_PASS, "admin"),
        (SUPPORT_EMAIL, SUPPORT_PASS, "support_staff"),
        (EMPLOYEE_EMAIL, EMPLOYEE_PASS, "employee"),
    ]
    for email, password, role in expected:
        data = login_user(base_url, email, password)
        user = data["user"]
        assert user.get("email") == email
        assert user.get("role") == role
        _assert_no_password_leaked(user)


def test_invalid_login_returns_401(base_url):
    resp = requests.post(
        f"{base_url}/api/auth/login",
        json={"email": EMPLOYEE_EMAIL, "password": "WrongPassword!999"},
        timeout=10,
    )
    assert resp.status_code == 401

    resp_unknown = requests.post(
        f"{base_url}/api/auth/login",
        json={"email": f"nobody_{uuid.uuid4().hex[:8]}@acmobility.test", "password": "Password123!"},
        timeout=10,
    )
    assert resp_unknown.status_code == 401


def test_register_login_and_me(base_url):
    email = f"reg_{uuid.uuid4().hex[:10]}@acmobility.test"
    reg_resp = requests.post(
        f"{base_url}/api/auth/register",
        json={
            "name": "Reg Apprentice",
            "email": email,
            "password": "StrongPassword123!",
            "department": "Fleet",
        },
        timeout=10,
    )
    assert reg_resp.status_code == 201, f"Expected 201 on register, got {reg_resp.status_code}: {reg_resp.text}"
    reg_user = reg_resp.json().get("user", {})
    assert reg_user.get("email") == email
    assert reg_user.get("role") == "employee"
    _assert_no_password_leaked(reg_user)

    login_data = login_user(base_url, email, "StrongPassword123!")
    me_resp = requests.get(
        f"{base_url}/api/auth/me",
        headers=auth_headers(login_data["token"]),
        timeout=10,
    )
    assert me_resp.status_code == 200
    me_user = me_resp.json().get("user", {})
    assert me_user.get("email") == email
    assert me_user.get("role") == "employee"
    _assert_no_password_leaked(me_user)


def test_duplicate_email_rejected(base_url):
    email = f"dup_{uuid.uuid4().hex[:10]}@acmobility.test"
    payload = {
        "name": "First User",
        "email": email,
        "password": "StrongPassword123!",
        "department": "IT",
    }
    first = requests.post(f"{base_url}/api/auth/register", json=payload, timeout=10)
    assert first.status_code == 201
    second = requests.post(f"{base_url}/api/auth/register", json=payload, timeout=10)
    assert second.status_code in (400, 409)


def test_register_validation_rejects_weak_input(base_url):
    short_pw = requests.post(
        f"{base_url}/api/auth/register",
        json={
            "name": "Short Pass",
            "email": f"weak_{uuid.uuid4().hex[:8]}@acmobility.test",
            "password": "123",
            "department": "IT",
        },
        timeout=10,
    )
    assert short_pw.status_code in (400, 422)

    missing_email = requests.post(
        f"{base_url}/api/auth/register",
        json={"name": "No Email", "password": "ValidPassword123!"},
        timeout=10,
    )
    assert missing_email.status_code in (400, 422)


def test_me_requires_valid_bearer_token(base_url):
    no_auth = requests.get(f"{base_url}/api/auth/me", timeout=10)
    assert no_auth.status_code == 401

    bad_auth = requests.get(
        f"{base_url}/api/auth/me",
        headers=auth_headers("invalid.token.value"),
        timeout=10,
    )
    assert bad_auth.status_code == 401

