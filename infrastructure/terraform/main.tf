terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

# Customer‑managed KMS key for database encryption
resource "aws_kms_key" "db" {
  description             = "KMS key for forum database encryption"
  deletion_window_in_days = 7
  enable_key_rotation     = true
}

resource "aws_db_subnet_group" "forum" {
  name       = "forum-db-subnet-group"
  subnet_ids = var.db_subnet_ids
}

resource "aws_rds_cluster" "forum" {
  cluster_identifier      = "forum-postgres-cluster"
  engine                 = "aurora-postgresql"
  engine_version         = var.engine_version
  master_username        = var.db_username
  master_password        = var.db_password
  database_name          = var.db_name
  backup_retention_period = 7
  preferred_backup_window = "03:00-04:00"
  vpc_security_group_ids  = [aws_security_group.db.id]
  db_subnet_group_name    = aws_db_subnet_group.forum.name
  storage_encrypted       = true
  kms_key_id             = aws_kms_key.db.arn
  apply_immediately       = true
}

resource "aws_rds_cluster_instance" "forum_instance" {
  count              = var.instance_count
  identifier         = "forum-postgres-${count.index}"
  cluster_identifier = aws_rds_cluster.forum.id
  instance_class     = var.instance_class
  engine             = aws_rds_cluster.forum.engine
  engine_version     = aws_rds_cluster.forum.engine_version
  publicly_accessible = false
  auto_minor_version_upgrade = true
}

# Security group allowing inbound from application subnets only
resource "aws_security_group" "db" {
  name   = "forum-db-sg"
  vpc_id = var.vpc_id
  ingress {
    description = "Postgres from app"
    from_port   = 5432
    to_port     = 5432
    protocol    = "tcp"
    cidr_blocks = var.app_cidr_blocks
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
  tags = {
    Name = "forum-db"
  }
}