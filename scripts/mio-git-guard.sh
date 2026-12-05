#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "ERROR: No estás dentro de un repositorio Git."
  exit 1
}

cd "$ROOT"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
elif [[ -f .env.example ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env.example
  set +a
else
  echo "ERROR: No se encuentra .env ni .env.example."
  exit 1
fi

REMOTE="${MIO_REMOTE:-origin}"
MAIN="${MIO_MAIN_BRANCH:-main}"
WORK="${MIO_WORK_BRANCH:-feature/etapa-4-diseno}"

fail() {
  echo "BLOQUEADO: $1"
  exit 1
}

case "${1:-check}" in
  check)
    echo "===== MIO MIO GIT GUARD ====="
    echo "Proyecto: ${MIO_PROJECT_NAME:-MIO MIO IA}"
    echo "Rama principal: $MAIN"
    echo "Rama de trabajo: $WORK"
    echo "Remoto: $REMOTE"
    echo "Force push: ${MIO_ALLOW_FORCE_PUSH:-false}"
    echo "Deploy: ${MIO_ALLOW_DEPLOY:-false}"
    echo
    echo "Rama actual:"
    git branch --show-current
    echo
    echo "Último commit:"
    git log -1 --format="%H%n%s"
    echo
    echo "Estado:"
    git status --short --branch
    echo
    echo "Configuración validada."
    ;;

  integrate)
    [[ "${MIO_ALLOW_FORCE_PUSH:-false}" == "false" ]] ||
      fail "La configuración de force push debe permanecer desactivada."

    [[ "$(git branch --show-current)" == "$WORK" ]] ||
      fail "Debes comenzar desde la rama $WORK."

    git diff --quiet && git diff --cached --quiet ||
      fail "Hay cambios rastreados o staged. Revísalos antes de integrar."

    git remote get-url "$REMOTE" >/dev/null 2>&1 ||
      fail "No existe el remoto $REMOTE."

    echo "Actualizando referencias remotas..."
    git fetch "$REMOTE"

    git show-ref --verify --quiet "refs/remotes/$REMOTE/$WORK" ||
      fail "No existe $REMOTE/$WORK."

    git show-ref --verify --quiet "refs/remotes/$REMOTE/$MAIN" ||
      fail "No existe $REMOTE/$MAIN."

    git merge-base --is-ancestor "$REMOTE/$WORK" HEAD ||
      fail "La rama remota de trabajo contiene cambios que no están en tu rama local."

    echo "Subiendo rama de trabajo..."
    git push "$REMOTE" "$WORK:$WORK"

    git switch "$MAIN"
    git merge --ff-only "$REMOTE/$MAIN"

    git merge-base --is-ancestor "$MAIN" "$WORK" ||
      fail "$WORK no contiene la historia de $MAIN. No se realizará el merge."

    echo "Integrando $WORK en $MAIN..."
    git merge --no-ff "$WORK" \
      -m "Merge etapa 4: diseño, accesibilidad y rendimiento"

    echo "Subiendo rama principal..."
    git push "$REMOTE" "$MAIN:$MAIN"

    echo
    echo "Integración completada."
    git status --short --branch
    ;;

  *)
    echo "Uso: bash scripts/mio-git-guard.sh [check|integrate]"
    exit 2
    ;;
esac
