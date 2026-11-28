import {
  BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode,
  Injectable, Param, Patch, Post, Put, Query, Res,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Response } from 'express';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import { Actor, allRoles, CurrentActor, Roles } from '../auth/auth';
import {
  Approval, CreditReview, LoanApplication, LoanDocument, LoanStatus, Notification, Role,
} from '../database/entities';
import { LoanInput, LoanPatch, LoanQuery, PositiveIdPipe } from './inputs';
import { addAudit, checkLoanVisibility, findLoan, requireSubmitted } from './loan-access';

@Injectable()
export class LoansService {
  constructor(
    @InjectRepository(LoanApplication) private readonly loans: Repository<LoanApplication>,
    private readonly db: DataSource,
  ) {}

  async list(actor: Actor, query: LoanQuery) {
    if (actor.role === Role.Client && query.clientId !== undefined) {
      throw new ForbiddenException('The clientId filter is only available to staff.');
    }
    const where: FindOptionsWhere<LoanApplication> = {};
    const clientId = actor.role === Role.Client ? actor.id : query.clientId;
    if (clientId !== undefined) where.clientId = clientId;
    if (query.applicationStatus !== undefined) where.applicationStatus = query.applicationStatus;
    return this.loans.findAndCount({
      where,
      order: { applicationDate: query.sort.startsWith('-') ? 'DESC' : 'ASC', applicationId: 'ASC' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
  }

  async get(actor: Actor, id: number) {
    const loan = await findLoan(this.db.manager, id);
    checkLoanVisibility(actor, loan);
    return loan;
  }

  async create(actor: Actor, input: LoanInput) {
    return this.db.transaction(async manager => {
      const loan = await manager.save(LoanApplication, {
        ...input,
        clientId: actor.id,
        applicationDate: new Date(),
        applicationStatus: LoanStatus.Submitted,
      });
      await addAudit(manager, actor, 'Submitted application ' + loan.applicationId);
      return loan;
    });
  }

  async update(actor: Actor, id: number, input: Partial<LoanInput>) {
    const { loanAmount, loanPurpose, termMonths } = input;
    if (loanAmount === undefined && loanPurpose === undefined && termMonths === undefined) {
      throw new BadRequestException('Supply at least one editable field.');
    }
    return this.db.transaction(async manager => {
      const loan = await findLoan(manager, id, true);
      checkLoanVisibility(actor, loan);
      requireSubmitted(loan);
      if (loanAmount !== undefined) loan.loanAmount = loanAmount;
      if (loanPurpose !== undefined) loan.loanPurpose = loanPurpose;
      if (termMonths !== undefined) loan.termMonths = termMonths;
      await addAudit(manager, actor, 'Updated application ' + id);
      return manager.save(LoanApplication, loan);
    });
  }

  async remove(actor: Actor, id: number) {
    await this.db.transaction(async manager => {
      const loan = await findLoan(manager, id, true);
      checkLoanVisibility(actor, loan);
      requireSubmitted(loan);
      const where = { applicationId: id };
      if (await manager.existsBy(LoanDocument, where) || await manager.existsBy(CreditReview, where) ||
          await manager.existsBy(Approval, where) || await manager.existsBy(Notification, where)) {
        throw new ConflictException('Remove related records before deleting this application.');
      }
      await manager.delete(LoanApplication, id);
      await addAudit(manager, actor, 'Deleted application ' + id);
    });
  }
}

export function setPageHeaders(response: Response, query: { page: number; limit: number }, total: number) {
  response.set({
    'X-Page': String(query.page),
    'X-Limit': String(query.limit),
    'X-Total-Count': String(total),
  });
}

@Controller('loan-applications')
export class LoansController {
  constructor(private readonly loans: LoansService) {}

  @Get()
  @Roles(...allRoles)
  async list(@CurrentActor() actor: Actor, @Query() query: LoanQuery, @Res({ passthrough: true }) res: Response) {
    const [items, total] = await this.loans.list(actor, query);
    setPageHeaders(res, query, total);
    return items;
  }

  @Get(':applicationId')
  @Roles(...allRoles)
  get(@CurrentActor() actor: Actor, @Param('applicationId', PositiveIdPipe) applicationId: number) {
    return this.loans.get(actor, applicationId);
  }

  @Post()
  @Roles(Role.Client)
  async create(@CurrentActor() actor: Actor, @Body() body: LoanInput, @Res({ passthrough: true }) res: Response) {
    const loan = await this.loans.create(actor, body);
    res.location('/api/v1/loan-applications/' + loan.applicationId);
    return loan;
  }

  @Put(':applicationId')
  @Roles(Role.Client)
  replace(@CurrentActor() actor: Actor, @Param('applicationId', PositiveIdPipe) id: number, @Body() input: LoanInput) {
    return this.loans.update(actor, id, input);
  }

  @Patch(':applicationId')
  @Roles(Role.Client)
  update(@CurrentActor() actor: Actor, @Param('applicationId', PositiveIdPipe) id: number, @Body() input: LoanPatch) {
    return this.loans.update(actor, id, input);
  }

  @Delete(':applicationId')
  @Roles(Role.Client, Role.Administrator)
  @HttpCode(204)
  remove(@CurrentActor() actor: Actor, @Param('applicationId', PositiveIdPipe) id: number) {
    return this.loans.remove(actor, id);
  }
}
