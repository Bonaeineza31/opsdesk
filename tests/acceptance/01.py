import json

import pytest
import requests

pytestmark = pytest.mark.challenge1


def test_package_json_valid_with_required_scripts(repo_root):
    pkg_path = repo_root / "package.json"
    assert pkg_path.exists(), "Missing package.json at repository root"

    pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
    scripts = pkg.get("scripts", {})
    assert isinstance(scripts, dict), "package.json 'scripts' must be an object"
    assert scripts.get("start"), "package.json must define a 'start' script"
    test_cmd = (scripts.get("test") or "").strip().lower()
    assert test_cmd and "no test specified" not in test_cmd, (
        "package.json must define a real 'test' script"
    )


def test_health_endpoint(base_url):
    resp = requests.get(f"{base_url}/health", timeout=10)
    assert resp.status_code == 200, f"Expected 200 from /health, got {resp.status_code}"
    data = resp.json()
    assert data.get("status") == "ok", f"Expected {{'status': 'ok'}}, got {data}"


def test_root_endpoint_responds(base_url):
    resp = requests.get(f"{base_url}/", timeout=10)
    assert resp.status_code == 200, f"Expected 200 from /, got {resp.status_code}"
    assert resp.text.strip(), "Root endpoint / returned an empty body"
