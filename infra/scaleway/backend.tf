# Remote state in Scaleway Object Storage; values come from backend.hcl (see backend.hcl.example)
# or -backend-config flags. State is additionally encrypted client-side via TF_ENCRYPTION
# (OpenTofu state encryption), because it holds the database password and SESSION_SECRET.
terraform {
  backend "s3" {}
}
