output "registry_endpoint" {
  description = "Push images here as <endpoint>/<service>:<git-sha>."
  value       = scaleway_registry_namespace.main.endpoint
}

output "web_default_domain" {
  description = "Scaleway-generated domain of the web container (before a custom domain is attached)."
  value       = scaleway_container.web.domain_name
}
