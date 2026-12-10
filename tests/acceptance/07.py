import json

import pytest
import requests

pytestmark = pytest.mark.challenge7

BACKEND_CANDIDATES = ("", "backend", "server", "api")


def _find_backend_pkg(repo_root):
    for sub in BACKEND_CANDIDATES:
        candidate = (repo_root / sub / "package.json") if sub else (repo_root / "package.json")
        if candidate.exists():
            return candidate
    return None


def test_deployment_docs_and_env_example_exist(repo_root):
    env_example = repo_root / ".env.example"
    if not env_example.exists():
        for sub in ("backend", "server", "api"):
            alt = repo_root / sub / ".env.example"
            if alt.exists():
                env_example = alt
                break

    deployment_doc = repo_root / "docs" / "DEPLOYMENT.md"
    assert env_example.exists() and env_example.read_text(encoding="utf-8").strip(), (
        "Missing or empty .env.example (at repo root or backend/.env.example)"
    )
    assert deployment_doc.exists() and len(deployment_doc.read_text(encoding="utf-8").strip()) >= 100, (
        "Missing or insufficient docs/DEPLOYMENT.md documenting Render and Vercel deployment"
    )


def test_cors_enabled_for_frontend_deployment(base_url):
    resp = requests.options(
        f"{base_url}/health",
        headers={
            "Origin": "https://opsdesk.vercel.app",
            "Access-Control-Request-Method": "GET",
        },
        timeout=10,
    )
    if "access-control-allow-origin" not in {k.lower() for k in resp.headers}:
        resp = requests.get(
            f"{base_url}/health",
            headers={"Origin": "https://opsdesk.vercel.app"},
            timeout=10,
        )
    allow_origin = next(
        (v for k, v in resp.headers.items() if k.lower() == "access-control-allow-origin"),
        None,
    )
    assert allow_origin in ("*", "https://opsdesk.vercel.app"), (
        "Backend must enable CORS (Access-Control-Allow-Origin) for Vercel frontend requests"
    )


def test_package_test_script_is_substantive(repo_root):
    pkg_path = _find_backend_pkg(repo_root)
    assert pkg_path is not None, "Missing backend package.json"
    pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
    test_cmd = pkg.get("scripts", {}).get("test", "").strip().lower()
    assert test_cmd and "no test specified" not in test_cmd, (
        "package.json 'test' script must execute real team tests"
    )
