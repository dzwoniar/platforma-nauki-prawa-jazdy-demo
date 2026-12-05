locals {
  name     = "platforma-${var.environment}"
  registry = scaleway_registry_namespace.main.endpoint
  services = {
    learning-api          = { port = 8081, addr_env = "LEARNING_API_ADDR" }
    identity-progress-api = { port = 8082, addr_env = "IDENTITY_PROGRESS_API_ADDR" }
    feedback-ops-api      = { port = 8083, addr_env = "FEEDBACK_OPS_API_ADDR" }
  }
}

resource "scaleway_registry_namespace" "main" {
  name      = local.name
  is_public = false
}

resource "scaleway_container_namespace" "main" {
  name = local.name
}

# --- PostgreSQL (progress store). Automated daily backups kept for 7 days. ---

resource "random_password" "db" {
  length           = 32
  special          = true
  override_special = "-_.~"
  min_upper        = 1
  min_lower        = 1
  min_numeric      = 1
  min_special      = 1
}

resource "scaleway_rdb_instance" "main" {
  name                      = local.name
  node_type                 = var.db_node_type
  engine                    = "PostgreSQL-16"
  is_ha_cluster             = false
  disable_backup            = false
  backup_schedule_frequency = 24
  backup_schedule_retention = 7
  user_name                 = "platforma"
  password                  = random_password.db.result
  volume_type               = "sbs_5k"
  volume_size_in_gb         = 10
  encryption_at_rest        = true
}

resource "scaleway_rdb_database" "progress" {
  instance_id = scaleway_rdb_instance.main.id
  name        = "learning_platform"
}

resource "random_password" "session" {
  length  = 48
  special = false
}

# --- Containers (scale to zero when idle to stay within budget). ---

resource "scaleway_container" "api" {
  for_each       = local.services
  name           = each.key
  namespace_id   = scaleway_container_namespace.main.id
  registry_image = "${local.registry}/${each.key}:${var.image_tag}"
  port           = each.value.port
  cpu_limit      = 250
  memory_limit   = 256
  min_scale      = 0
  max_scale      = 2
  privacy        = "public"
  protocol       = "http1"
  http_option    = "redirected"
  deploy         = true

  environment_variables = merge(
    { (each.value.addr_env) = ":${each.value.port}" },
    each.key == "identity-progress-api" ? { OIDC_ISSUER = var.oidc_issuer, OIDC_AUDIENCE = var.oidc_project_id } : {},
  )
  secret_environment_variables = each.key == "identity-progress-api" ? {
    DATABASE_URL = format(
      "postgres://%s:%s@%s:%d/%s?sslmode=require",
      scaleway_rdb_instance.main.user_name,
      random_password.db.result,
      scaleway_rdb_instance.main.load_balancer[0].ip,
      scaleway_rdb_instance.main.load_balancer[0].port,
      scaleway_rdb_database.progress.name,
    )
  } : {}
}

resource "scaleway_container" "web" {
  name           = "web"
  namespace_id   = scaleway_container_namespace.main.id
  registry_image = "${local.registry}/web:${var.image_tag}"
  port           = 3000
  cpu_limit      = 500
  memory_limit   = 512
  min_scale      = 0
  max_scale      = 3
  privacy        = "public"
  protocol       = "http1"
  http_option    = "redirected"
  deploy         = true

  environment_variables = {
    LEARNING_API_BASE_URL     = "https://${scaleway_container.api["learning-api"].domain_name}"
    PROGRESS_API_BASE_URL     = "https://${scaleway_container.api["identity-progress-api"].domain_name}"
    FEEDBACK_OPS_API_BASE_URL = "https://${scaleway_container.api["feedback-ops-api"].domain_name}"
    OIDC_ISSUER               = var.oidc_issuer
    OIDC_CLIENT_ID            = var.oidc_client_id
    OIDC_REDIRECT_URI         = "${var.public_web_url}/api/auth/callback/zitadel"
    OIDC_SCOPE                = "openid urn:zitadel:iam:org:project:id:${var.oidc_project_id}:aud"
  }
  secret_environment_variables = {
    SESSION_SECRET = random_password.session.result
  }
}
