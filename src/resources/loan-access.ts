import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Actor } from '../auth/auth';
import { AuditLog, LoanApplication, LoanStatus, Role } from '../database/entities';

export async function findLoan(manager: EntityManager, applicationId: number, write = false) {
  const loan = await manager.findOne(LoanApplication, {
    where: { applicationId },
    ...(write ? { lock: { mode: 'pessimistic_write' } } : {}),
  });
  if (!loan) throw new NotFoundException('Loan application not found.');
  return loan;
}

export function checkLoanVisibility(actor: Actor, loan: LoanApplication) {
  if (actor.role === Role.Client && actor.id !== loan.clientId) {
    throw new ForbiddenException('This application belongs to another client.');
  }
}

export function requireSubmitted(loan: LoanApplication) {
  if (loan.applicationStatus !== LoanStatus.Submitted) {
    throw new ConflictException('The application must be Submitted.');
  }
}

export async function addAudit(manager: EntityManager, actor: Actor, action: string) {
  await manager.insert(AuditLog, { userId: actor.id, action, actionDate: new Date() });
}
