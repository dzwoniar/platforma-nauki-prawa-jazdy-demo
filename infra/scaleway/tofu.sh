#!/usr/bin/env bash
# Runs pinned OpenTofu in a container against infra/scaleway, passing only the variables it needs.
# Used by .github/workflows/deploy.yml; works locally with the same environment variables.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
image="ghcr.io/opentofu/opentofu:1.10.7@sha256:01b52d71efd6f40aa7b2a07c555b47719c980bd6e4b30c9ee1d12a242c553ae0"
command="${1:?usage: tofu.sh <command> [args...]}"
shift

extra=()
case "$command" in
  init)
    extra=(
      -backend-config="bucket=${TF_STATE_BUCKET:?}"
      -backend-config="key=platforma/${TARGET_ENV:?}.tfstate"
      -backend-config="region=fr-par"
      -backend-config='endpoints={s3="https://s3.fr-par.scw.cloud"}'
      -backend-config="use_lockfile=true"
      -backend-config="skip_credentials_validation=true"
      -backend-config="skip_region_validation=true"
      -backend-config="skip_requesting_account_id=true"
      -backend-config="skip_s3_checksum=true"
    )
    ;;
  plan|apply|destroy)
    extra=(
      -var "environment=${TARGET_ENV:?}"
      -var "image_tag=${IMAGE_TAG:?}"
      -var "public_web_url=${PUBLIC_WEB_URL:?}"
    )
    ;;
esac

exec docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e SCW_ACCESS_KEY -e SCW_SECRET_KEY -e SCW_DEFAULT_PROJECT_ID \
  -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e TF_ENCRYPTION \
  -v "$here:/work" -w /work --entrypoint tofu "$image" "$command" "$@" "${extra[@]}"
