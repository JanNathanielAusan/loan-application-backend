import {
  Body, ConflictException, Controller, ForbiddenException, Get, Injectable, NotFoundException, Param, Post, Query, Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { Actor, allRoles, CurrentActor, Roles } from '../auth/auth';
import {
  Approval, AuditLog, CreditReview, Decision, LoanStatus, Notification, Role, staff, UserAccount,
} from '../database/entities';
import { ApplicationQuery, ApprovalInput, AuditQuery, PositiveIdPipe, ReviewInput } from './inputs';
import { addAudit, checkLoanVisibility, findLoan } from './loan-access';
import { setPageHeaders } from './loans';

@Injectable()
export class WorkflowService {
  constructor(private readonly db: DataSource) {}

  async account(actor: Actor, userId: number) {
    if (actor.role !== Role.Administrator && userId !== actor.id) {
      throw new ForbiddenException('You can only view your own account.');
    }
    const result = await this.db.manager.findOneBy(UserAccount, { userId });
    if (!result) throw new NotFoundException('User account not found.');
    return result;
  }

  async reviews(applicationId: number) {
    await findLoan(this.db.manager, applicationId);
    return this.db.manager.find(CreditReview, { where: { applicationId }, order: { reviewId: 'ASC' } });
  }

  async review(actor: Actor, input: ReviewInput) {
    return this.db.transaction(async manager => {
      const loan = await findLoan(manager, input.applicationId, true);
      if (loan.applicationStatus !== LoanStatus.Submitted && loan.applicationStatus !== LoanStatus.UnderReview) {
        throw new ConflictException('The application already has a final decision.');
      }
      const review = await manager.save(CreditReview, {
        ...input,
        remarks: input.remarks ?? null,
        reviewerId: actor.id,
        reviewDate: new Date(),
      });
      if (loan.applicationStatus === LoanStatus.Submitted) {
        loan.applicationStatus = LoanStatus.UnderReview;
        await manager.save(loan);
      }
      await addAudit(manager, actor, 'Recorded credit review for application ' + loan.applicationId);
      return review;
    });
  }

  async approve(actor: Actor, input: ApprovalInput) {
    return this.db.transaction(async manager => {
      const { applicationId, decision } = input;
      const loan = await findLoan(manager, applicationId, true);
      if (await manager.existsBy(Approval, { applicationId })) {
        throw new ConflictException('Final decision already exists.');
      }
      if (loan.applicationStatus !== LoanStatus.UnderReview ||
          !await manager.existsBy(CreditReview, { applicationId })) {
        throw new ConflictException('An UnderReview application with a credit review is required.');
      }
      const time = new Date();
      const approval = await manager.save(Approval, {
        ...input,
        remarks: input.remarks ?? null,
        managerId: actor.id,
        decisionDate: time,
      });
      loan.applicationStatus = decision === Decision.Approved ? LoanStatus.Approved : LoanStatus.Rejected;
      await manager.save(loan);
      await manager.insert(Notification, {
        applicationId,
        channel: 'Email',
        message: 'Your loan application ' + applicationId + ' was ' + decision.toLowerCase() + '.',
        deliveryStatus: 'Pending',
        createdAt: time,
      });
      await addAudit(manager, actor, decision + ' application ' + applicationId);
      return approval;
    });
  }

  async notifications(actor: Actor, applicationId: number) {
    const loan = await findLoan(this.db.manager, applicationId);
    checkLoanVisibility(actor, loan);
    return this.db.manager.find(Notification, { where: { applicationId }, order: { notificationId: 'ASC' } });
  }

  async audit(query: AuditQuery) {
    const where: FindOptionsWhere<AuditLog> = query.userId === undefined ? {} : { userId: query.userId };
    return this.db.manager.findAndCount(AuditLog, {
      where,
      order: { actionDate: query.sort.startsWith('-') ? 'DESC' : 'ASC', logId: 'ASC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
  }
}

@Controller()
export class WorkflowController {
  constructor(private readonly workflow: WorkflowService) {}

  @Get('user-accounts/:userId')
  @Roles(Role.Client, Role.Administrator)
  account(@CurrentActor() actor: Actor, @Param('userId', PositiveIdPipe) userId: number) {
    return this.workflow.account(actor, userId);
  }

  @Get('credit-reviews')
  @Roles(...staff)
  reviews(@Query() query: ApplicationQuery) {
    return this.workflow.reviews(query.applicationId);
  }

  @Post('credit-reviews')
  @Roles(Role.LoanOfficer, Role.CreditAnalyst)
  review(@CurrentActor() actor: Actor, @Body() input: ReviewInput) {
    return this.workflow.review(actor, input);
  }

  @Post('approvals')
  @Roles(Role.BranchManager)
  approve(@CurrentActor() actor: Actor, @Body() input: ApprovalInput) {
    return this.workflow.approve(actor, input);
  }

  @Get('notifications')
  @Roles(...allRoles)
  notifications(@CurrentActor() actor: Actor, @Query() query: ApplicationQuery) {
    return this.workflow.notifications(actor, query.applicationId);
  }

  @Get('audit-logs')
  @Roles(Role.Administrator)
  async audit(@Query() query: AuditQuery, @Res({ passthrough: true }) response: Response) {
    const [items, total] = await this.workflow.audit(query);
    setPageHeaders(response, query, total);
    return items;
  }
}
