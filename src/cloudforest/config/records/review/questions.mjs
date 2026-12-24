export default [
  {
    "card": "s3-when-8",
    "choices": [
      {
        "name": "Amazon EBS",
        "service": "amazon-ebs"
      },
      {
        "name": "Amazon EFS",
        "right": true,
        "service": "amazon-efs"
      },
      {
        "name": "Amazon FSx",
        "service": "amazon-fsx"
      }
    ],
    "clue": "Several servers read and write one shared folder at once",
    "id": "when8",
    "line": "amazon-s3:instead-2",
    "quote": {
      "page": "https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html",
      "text": "Amazon EFS supports the Network File System version 4 (NFSv4.1 and NFSv4.0) protocol"
    },
    "sample": true,
    "service": "amazon-s3",
    "soupSection": "else",
    "why": "Several servers read and write one shared folder at once: EFS is a file system that servers mount over NFS",
    "wrongPick": 0
  },
  {
    "card": "s3-how-a",
    "choices": [
      {
        "name": "Object Lock"
      },
      {
        "name": "Replication",
        "right": true
      },
      {
        "name": "S3 Lifecycle"
      }
    ],
    "clue": "Source and destination buckets both need Versioning on.",
    "id": "ace",
    "line": "amazon-s3:requires-2",
    "quote": {
      "page": "https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication-requirements.html",
      "text": "Both source and destination buckets must have versioning enabled."
    },
    "sample": true,
    "service": "amazon-s3",
    "why": "Source and destination buckets both need Versioning on.",
    "wrongPick": 0
  },
  {
    "card": "s3-what-q",
    "choices": [
      {
        "name": "S3 Standard",
        "right": true
      },
      {
        "name": "S3 Standard-IA"
      },
      {
        "name": "S3 Intelligent-Tiering"
      }
    ],
    "clue": "The default class, for data read often, with millisecond access",
    "id": "queen",
    "line": "amazon-s3:definition-11",
    "quote": {
      "page": "https://docs.aws.amazon.com/AmazonS3/latest/userguide/storage-class-intro.html",
      "text": "S3 Standard (STANDARD) Frequently accessed data (more than once a month) with millisecond access"
    },
    "sample": true,
    "service": "amazon-s3",
    "soupSection": "choosing",
    "why": "The default class, for data read often, with millisecond access",
    "wrongPick": 1
  }
];
