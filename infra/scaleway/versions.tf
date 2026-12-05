terraform {
  required_version = ">= 1.10.0"
  required_providers {
    scaleway = {
      source  = "scaleway/scaleway"
      version = "~> 2.60"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.7"
    }
  }
}

# Credentials come from SCW_ACCESS_KEY / SCW_SECRET_KEY / SCW_DEFAULT_PROJECT_ID in the operator's
# environment, never from this repository.
provider "scaleway" {
  region = var.region
  zone   = "${var.region}-1"
}
