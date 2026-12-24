// The quiz catalogue uses these representative icons and the storage example; locale validation accepts figures in the listed names.
export default {
	quizIcons: {
		all: ["amazon-ec2", "amazon-fsx", "aws-secrets-manager"],
		compute: ["amazon-ec2", "aws-lambda", "aws-batch"],
		containers: ["amazon-ecs", "aws-fargate", "amazon-ecr"],
		storage: ["amazon-fsx", "amazon-s3", "amazon-efs"],
		databases: ["amazon-dynamodb", "amazon-neptune", "amazon-elasticache"],
		networking: ["amazon-vpc", "elastic-load-balancing", "aws-direct-connect"],
		identity: ["aws-iam", "aws-iam-identity-center", "amazon-cognito"],
		analytics: ["amazon-opensearch-service", "aws-glue", "amazon-redshift"],
		management: [
			"aws-service-catalog",
			"aws-cloudtrail",
			"aws-systems-manager",
		],
	},
	quiz: "storage",
	namesWithFigures: [
		"Amazon Linux 2",
		"CC BY-SA 4.0",
		"SIL Open Font License 1.1",
	],
};
