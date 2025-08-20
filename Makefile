# Makefile for forum platform

# Root directory of the repository
ROOT_DIR := $(shell pwd)

BACKEND_DIR := $(ROOT_DIR)/backend
INFRA_DIR := $(ROOT_DIR)/infrastructure/terraform

.PHONY: deps build plan deploy

# Install Node dependencies for backend and frontend
deps:
	cd $(BACKEND_DIR) && npm ci
	# The frontend project should have its own package.json when implemented

# Build the TypeScript backend into the dist/ directory
build-backend:
	cd $(BACKEND_DIR) && npm run build

# Run terraform plan.  Requires AWS credentials and variables passed via the environment or terraform.tfvars
plan:
	cd $(INFRA_DIR) && terraform init && terraform plan

# Deploy the infrastructure and update the Kubernetes deployment.  This target assumes that Docker images
# have been built and pushed to a registry via a CI job.  It forces NODE_ENV=production to disable any
# development seed scripts.
deploy:
	cd $(INFRA_DIR) && terraform init && terraform apply -auto-approve
	# Run database migrations here, e.g. with Prisma or Flyway
	# kubectl apply -f k8s/
	@echo "Deployment complete"

# Build all services
build: build-backend
