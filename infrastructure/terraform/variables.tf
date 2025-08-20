variable "aws_region" {
  description = "AWS region for deployment"
  type        = string
}

variable "vpc_id" {
  description = "VPC ID where the database and application reside"
  type        = string
}

variable "db_subnet_ids" {
  description = "List of subnets for the RDS subnet group"
  type        = list(string)
}

variable "app_cidr_blocks" {
  description = "CIDR blocks for application pods allowed to connect to the database"
  type        = list(string)
}

variable "db_name" {
  description = "Initial database name"
  type        = string
  default     = "forum"
}

variable "db_username" {
  description = "Master username for PostgreSQL.  Should be stored in secrets manager and injected at apply time."
  type        = string
}

variable "db_password" {
  description = "Master password for PostgreSQL.  Should be stored in secrets manager and injected at apply time."
  type        = string
  sensitive   = true
}

variable "engine_version" {
  description = "Aurora PostgreSQL engine version"
  type        = string
  default     = "15.3"
}

variable "instance_class" {
  description = "Instance class for the database nodes"
  type        = string
  default     = "db.r6g.large"
}

variable "instance_count" {
  description = "Number of database instances in the cluster"
  type        = number
  default     = 2
}