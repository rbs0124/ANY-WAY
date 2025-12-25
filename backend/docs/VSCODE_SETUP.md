# VS Code 설정 가이드 (Ruff / Pyright / 포매터)

이 문서는 ANY-WAY 백엔드(backend 디렉터리)에서 VS Code로 Ruff(린트/포맷), Pyright(타입체크), Black(선택 포매터)을 일관되게 사용하는 방법을 정리한 가이드입니다.

핵심 요약:
- 의존성 설치: uv sync --extra dev
- VS Code 인터프리터: backend/.venv 선택
- 기본 포매터: Ruff Formatter(권장) 또는 Black 중 하나 선택
- 린트/타입체크: Ruff + Pylance(Pyright) 사용


## 1) 사전 준비

1. VS Code 설치
2. 확장 프로그램 설치
   - Python (ms-python.python)
   - Pylance (ms-python.vscode-pylance)
   - Ruff (charliermarsh.ruff)
3. 개발 의존성 설치(백엔드 디렉터리에서):
   - cd ANY-WAY/backend
   - uv sync --extra dev
   - 이 명령으로 ruff/pyright/black 등 개발 도구가 .venv에 설치됩니다.

권장: VS Code를 ANY-WAY/backend 폴더 단위로 열어주세요(워크스페이스 루트 = backend).


## 2) Python 인터프리터 선택

- VS Code 오른쪽 하단의 Python 인터프리터 선택 → 프로젝트의 가상환경(.venv)을 선택
  - Windows: ANY-WAY/backend/.venv/Scripts/python.exe
  - macOS/Linux: ANY-WAY/backend/.venv/bin/python
- 올바른 인터프리터가 선택되어야 Ruff/Black 등의 도구를 워크스페이스 버전으로 일관되게 사용할 수 있습니다.


## 3) 포매터 선택 가이드

프로젝트는 Ruff 포맷(line-length=88)과 Black이 함께 설치되어 있습니다. 팀 표준에 맞춰 둘 중 하나만 기본 포매터로 사용하세요.

옵션 A) Ruff Formatter(권장)
- 빠르고, Ruff 린트 규칙과 일관된 포맷을 제공합니다.
- 포맷 + import 정리(ruff --fix / isort 대체)까지 한 번에 처리 가능.

옵션 B) Black
- Black 스타일에 익숙한 팀이라면 선택 가능(라인 길이 88은 동일).
- import 정리는 Ruff의 organizeImports를 함께 사용하세요.

두 옵션을 혼용하지 마세요. (예: Format On Save는 Ruff만 사용, CLI에서만 Black 실행 등으로 이중 포맷을 피하기)


## 4) 권장 settings.json (워크스페이스)

아래 설정을 .vscode/settings.json에 추가하세요. (없으면 새로 생성)

A. Ruff Formatter 사용(권장):

```json
{
  // 인터프리터(가능하면 OS별로 맞춰 설정)
  "python.defaultInterpreterPath": "${workspaceFolder}/.venv/Scripts/python.exe",

  // 포맷: Ruff를 기본 포매터로 사용
  "editor.formatOnSave": true,
  "[python]": {
    "editor.defaultFormatter": "charliermarsh.ruff"
  },

  // Ruff - lint/수정/정렬
  "ruff.lint.enable": true,
  "ruff.lint.run": "onSave",
  "editor.codeActionsOnSave": {
    "source.fixAll.ruff": "always",
    "source.organizeImports.ruff": "always"
  },

  // Ruff가 워크스페이스 도구(uv 가상환경)로 실행되도록 강제
  // (전역 번들 대신, 프로젝트에 선언된 버전을 사용)
  "ruff.path": ["uv", "run", "ruff"],

  // Pylance(Pyright) 타입 체크 모드: 프로젝트 기본(basic)
  "python.analysis.typeCheckingMode": "basic",

  // 터미널이 기본으로 backend에서 열리도록
  "terminal.integrated.cwd": "${workspaceFolder}"
}
```

B. Black 포매터 사용(대안):

```json
{
  "python.defaultInterpreterPath": "${workspaceFolder}/.venv/Scripts/python.exe",

  // 포맷: Black을 기본 포매터로 사용
  "editor.formatOnSave": true,
  "python.formatting.provider": "black",
  "[python]": {
    "editor.defaultFormatter": "ms-python.python"
  },

  // Ruff는 린트 + organize imports + fixAll만 담당
  "ruff.lint.enable": true,
  "ruff.lint.run": "onSave",
  "editor.codeActionsOnSave": {
    "source.fixAll.ruff": "always",
    "source.organizeImports.ruff": "always"
  },
  "ruff.path": ["uv", "run", "ruff"],

  "python.analysis.typeCheckingMode": "basic",
  "terminal.integrated.cwd": "${workspaceFolder}"
}
```

참고:
- Windows가 아닌 OS에서는 python.defaultInterpreterPath를 다음으로 교체:
  - macOS/Linux: "${workspaceFolder}/.venv/bin/python"
- ruff.path를 ["uv","run","ruff"]로 지정하면 VS Code가 uv 가상환경의 ruff를 실행합니다(프로젝트 버전과 일치).


## 5) Pyright(타입 체크) 동작

- VS Code 내 타입 체크는 Pylance가 담당하며, pyrightconfig.json(루트)에 정의된 설정을 자동 인식합니다.
- 현재 프로젝트 기본값은 "typeCheckingMode": "basic" 입니다.
- 좀 더 엄격하게 보고 싶다면 사용자/워크스페이스 설정에서 다음을 일시적으로 바꿔보세요:
  - "python.analysis.typeCheckingMode": "strict"


## 6) CLI 작업을 VS Code에서 쉽게 실행(선택)

작업 메뉴에서 Ruff/Black/Pyright를 실행할 수 있도록 .vscode/tasks.json에 아래를 추가할 수 있습니다.

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "lint (ruff check)",
      "type": "shell",
      "command": "uv run ruff check .",
      "options": { "cwd": "${workspaceFolder}" },
      "problemMatcher": "$eslint-stylish"
    },
    {
      "label": "format (ruff)",
      "type": "shell",
      "command": "uv run ruff format .",
      "options": { "cwd": "${workspaceFolder}" }
    },
    {
      "label": "format (black)",
      "type": "shell",
      "command": "uv run black .",
      "options": { "cwd": "${workspaceFolder}" }
    },
    {
      "label": "type-check (pyright)",
      "type": "shell",
      "command": "uv run pyright",
      "options": { "cwd": "${workspaceFolder}" }
    }
  ]
}
```

- Ruff 포매터를 팀 표준으로 쓰는 경우 "format (black)" 태스크는 빼도 됩니다.
- 문제 패널 연동(problemMatcher)은 Ruff가 별도 포맷을 쓰므로 단순 참고용입니다.


## 7) 자주 발생하는 문제 해결

- 포맷이 두 번 적용되거나 충돌
  - Ruff Formatter와 Black을 동시에 Format On Save로 두지 마세요.
  - "[python].editor.defaultFormatter"가 한 가지만 가리키도록 하세요.

- 린트 메시지가 이중으로 뜸
  - Python 확장의 Pylint/Flake8이 켜져 있지 않은지 확인하고 비활성화하세요.
  - 린트는 Ruff만 사용합니다.

- Ruff/Black이 실행되지 않음
  - 인터프리터가 프로젝트 .venv로 설정되어 있는지 확인
  - uv sync --extra dev 로 개발 도구가 설치되어 있는지 확인
  - ruff.path가 ["uv","run","ruff"]로 설정되어 있으면 uv가 PATH에 있어야 합니다.

- 타입 경고가 너무 많음/적음
  - "python.analysis.typeCheckingMode"를 basic/standard/strict로 조절
  - 세밀한 규칙 변경은 pyrightconfig.json에서 수행

- 저장 시 import가 정리되지 않음
  - editor.codeActionsOnSave의 source.organizeImports.ruff 항목이 "always"인지 확인


## 8) 유용한 커맨드(터미널)

- 린트: uv run ruff check .
- 포맷(Ruff): uv run ruff format .
- 포맷(Black): uv run black .
- 타입체크: uv run pyright


## 9) 참고

- 도구 버전/규칙
  - Ruff 설정: pyproject.toml [tool.ruff]
  - Pyright 설정: pyrightconfig.json
- 개발 의존성 설치: uv sync --extra dev
- 메일 테스트/슈퍼유저/컬렉션 사용 등은 docs/DEVELOPER_ONBOARDING.md, docs/MAILHOG_SETUP.md 참고

이 설정으로 VS Code 저장 시 자동 포맷/임포트 정리, 실시간 린트, 타입 진단이 안정적으로 동작합니다. 팀에서 Ruff Formatter 또는 Black 중 하나를 표준으로 합의해 사용하시길 권장합니다.
