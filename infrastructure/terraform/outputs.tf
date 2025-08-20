output "database_endpoint" {
  description = "Endpoint of the Aurora cluster"
  value       = aws_rds_cluster.forum.endpoint
}

output "database_reader_endpoint" {
  description = "Reader endpoint of the Aurora cluster"
  value       = aws_rds_cluster.forum.reader_endpoint
}

output "kms_key_id" {
  description = "ARN of the KMS key used for encryption"
  value       = aws_kms_key.db.arn
}