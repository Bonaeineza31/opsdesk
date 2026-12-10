import os
import uuid
from pathlib import Path

import pytest
import requests

REPO_ROOT = Path(__file__).resolve().parents[2]
ACTIVE_CHALLENGE_FILE = REPO_ROOT / ".github" / "ACTIVE_CHALLENGE"

ADMIN_EMAIL = "admin@acmobility.test"
ADMIN_PASS = "AdminPass123!"
SUPPORT_EMAIL = "support@acmobility.test"
SUPPORT_PASS = "SupportPass123!"
EMPLOYEE_EMAIL = "employee@acmobility.test"
EMPLOYEE_PASS = "EmployeePass123!"


def get_active_challenge() -> int:
    env_val = os.environ.get("ACTIVE_CHALLENGE", "").strip()
    if env_val.isdigit():
        return int(env_val)
    if ACTIVE_CHALLENGE_FILE.exists():
        raw = ACTIVE_CHALLENGE_FILE.read_text(encoding="utf-8").strip()
        if raw.isdigit():
            return int(raw)
    return 1


def pytest_collection_modifyitems(config, items):
    active = get_active_challenge()
    for item in items:
        for level in range(1, 8):
            if item.get_closest_marker(f"challenge{level}") and level > active:
                item.add_marker(
                    pytest.mark.skip(
                        reason=f"Challenge {level} is locked (ACTIVE_CHALLENGE={active})"
                    )
                )


@pytest.fixture(scope="session")
def base_url() -> str:
    return os.environ.get("OPSDESK_BASE_URL", "http://127.0.0.1:8080").rstrip("/")


@pytest.fixture(scope="session")
def repo_root() -> Path:
    return REPO_ROOT


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def login_user(base_url: str, email: str, password: str) -> dict:
    resp = requests.post(
        f"{base_url}/api/auth/login",
        json={"email": email, "password": password},
        timeout=10,
    )
    assert resp.status_code == 200, f"Login failed for {email}: {resp.status_code} {resp.text}"
    data = resp.json()
    assert "token" in data and data["token"], f"Missing token in login response: {data}"
    assert "user" in data, f"Missing user in login response: {data}"
    return data


def register_employee(
    base_url: str,
    name: str = "Test Apprentice",
    department: str = "Operations",
    password: str = "TestPass123!",
    email: str | None = None,
) -> tuple[dict, str]:
    email = email or f"emp_{uuid.uuid4().hex[:10]}@acmobility.test"
    resp = requests.post(
        f"{base_url}/api/auth/register",
        json={
            "name": name,
            "email": email,
            "password": password,
            "department": department,
        },
        timeout=10,
    )
    assert resp.status_code == 201, f"Register failed: {resp.status_code} {resp.text}"
    login_data = login_user(base_url, email, password)
    return login_data["user"], login_data["token"]


def create_ticket(
    base_url: str,
    token: str,
    title: str | None = None,
    description: str = "Synthetic test ticket for automated verification.",
    department: str = "IT",
    priority: str = "medium",
) -> dict:
    title = title or f"Support issue {uuid.uuid4().hex[:8]}"
    resp = requests.post(
        f"{base_url}/api/tickets",
        headers=auth_headers(token),
        json={
            "title": title,
            "description": description,
            "department": department,
            "priority": priority,
        },
        timeout=10,
    )
    assert resp.status_code == 201, f"Create ticket failed: {resp.status_code} {resp.text}"
    body = resp.json()
    assert "ticket" in body, f"Missing 'ticket' wrapper in response: {body}"
    return body["ticket"]
