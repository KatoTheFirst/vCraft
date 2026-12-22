-- Separate migration: a new enum value cannot be used in the transaction that adds it.
ALTER TYPE "Approval" ADD VALUE 'RESTRICTED';
ALTER TYPE "Approval" ADD VALUE 'BANNED';
