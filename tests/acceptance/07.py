import json

import pytest

pytestmark = pytest.mark.challenge7


def test_deployment_artifacts_exist(repo_root):
    dockerfile = repo_root / "Dockerfile"
    env_example = repo_root / ".env.example"
    deployment_doc = repo_root / "docs" / "DEPLOYMENT.md"

    assert dockerfile.exists() and dockerfile.read_text(encoding="utf-8").strip(), (
        "Missing or empty Dockerfile at repository root"
    )
    assert env_example.exists() and env_example.read_text(encoding="utf-8").strip(), (
        "Missing or empty .env.example at repository root"
    )
    assert deployment_doc.exists() and len(deployment_doc.read_text(encoding="utf-8").strip()) >= 100, (
        "Missing or insufficient docs/DEPLOYMENT.md"
    )


def test_dockerfile_valid_directives(repo_root):
    content = (repo_root / "Dockerfile").read_text(encoding="utf-8").upper()
    assert "FROM " in content, "Dockerfile must include a FROM instruction"
    assert ("CMD " in content or "ENTRYPOINT " in content), (
        "Dockerfile must include a CMD or ENTRYPOINT instruction"
    )


def test_package_test_script_is_substantive(repo_root):
    pkg = json.loads((repo_root / "package.json").read_text(encoding="utf-8"))
    test_cmd = pkg.get("scripts", {}).get("test", "").strip().lower()
    assert test_cmd and "no test specified" not in test_cmd, (
        "package.json 'test' script must execute real team tests"
    )
