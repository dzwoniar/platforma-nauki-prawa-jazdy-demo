variable "environment" {
  description = "staging or production; prefixes every resource name."
  type        = string
  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "environment must be staging or production."
  }
}

variable "region" {
  description = "EU region (ADR-0005)."
  type        = string
  default     = "fr-par"
  validation {
    condition     = contains(["fr-par", "nl-ams", "pl-waw"], var.region)
    error_message = "Only EU regions are allowed."
  }
}

variable "image_tag" {
  description = "Immutable image tag (git SHA) pushed to the registry namespace."
  type        = string
}

variable "public_web_url" {
  description = "Public HTTPS origin of the web app, e.g. https://staging.example.pl (used for the OIDC redirect URI)."
  type        = string
  validation {
    condition     = startswith(var.public_web_url, "https://")
    error_message = "public_web_url must use https."
  }
}

variable "oidc_issuer" {
  type    = string
  default = "https://<twoja-instancja>.zitadel.cloud"
}

variable "oidc_client_id" {
  type    = string
  default = "<client-id>"
}

variable "oidc_project_id" {
  type    = string
  default = "<project-id>"
}

variable "db_node_type" {
  description = "Smallest managed PostgreSQL node keeps the budget near 30 EUR/month (ADR-0005)."
  type        = string
  default     = "DB-DEV-S"
}
