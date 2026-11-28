import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Injectable, NotFoundException, Param, Patch, Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { DataSource, EntityManager } from 'typeorm';
import { Actor, allRoles, CurrentActor, Roles } from '../auth/auth';
import { LoanDocument, Role } from '../database/entities';
import { DocumentInput, DocumentPatch, PositiveIdPipe } from './inputs';
import { addAudit, checkLoanVisibility, findLoan, requireSubmitted } from './loan-access';

@Injectable()
export class DocumentsService {
  constructor(private readonly db: DataSource) {}

  async list(actor: Actor, applicationId: number) {
    const loan = await findLoan(this.db.manager, applicationId);
    checkLoanVisibility(actor, loan);
    return this.db.manager.find(LoanDocument, { where: { applicationId }, order: { documentId: 'ASC' } });
  }

  async get(actor: Actor, id: number) {
    const document = await this.findDocument(this.db.manager, id);
    const loan = await findLoan(this.db.manager, document.applicationId);
    checkLoanVisibility(actor, loan);
    return document;
  }

  async create(actor: Actor, input: DocumentInput) {
    const prefix = 'loan-documents/' + input.applicationId + '/';
    const fileName = input.filePath.slice(prefix.length);
    if (!input.filePath.startsWith(prefix) || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(fileName)) {
      throw new BadRequestException('Use loan-documents/<applicationId>/<filename> for the file reference.');
    }
    return this.db.transaction(async manager => {
      const loan = await findLoan(manager, input.applicationId, true);
      checkLoanVisibility(actor, loan);
      requireSubmitted(loan);
      const document = await manager.save(LoanDocument, { ...input, uploadDate: new Date() });
      await addAudit(manager, actor, 'Attached document ' + document.documentId + ' to application ' + loan.applicationId);
      return document;
    });
  }

  async update(actor: Actor, id: number, input: DocumentPatch) {
    return this.db.transaction(async manager => {
      const document = await this.lockEditableDocument(manager, actor, id);
      document.documentType = input.documentType;
      await addAudit(manager, actor, 'Updated document ' + id);
      return manager.save(LoanDocument, document);
    });
  }

  async remove(actor: Actor, id: number) {
    await this.db.transaction(async manager => {
      await this.lockEditableDocument(manager, actor, id);
      await manager.delete(LoanDocument, id);
      await addAudit(manager, actor, 'Deleted document ' + id);
    });
  }

  private async lockEditableDocument(manager: EntityManager, actor: Actor, documentId: number) {
    const current = await this.findDocument(manager, documentId);
    const loan = await findLoan(manager, current.applicationId, true);
    checkLoanVisibility(actor, loan);
    requireSubmitted(loan);
    return this.findDocument(manager, documentId, true);
  }

  private async findDocument(manager: EntityManager, documentId: number, write = false) {
    const document = await manager.findOne(LoanDocument, {
      where: { documentId },
      ...(write ? { lock: { mode: 'pessimistic_write' } } : {}),
    });
    if (!document) throw new NotFoundException('Document not found.');
    return document;
  }
}

@Controller()
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get('loan-applications/:applicationId/documents')
  @Roles(...allRoles)
  list(@CurrentActor() actor: Actor, @Param('applicationId', PositiveIdPipe) applicationId: number) {
    return this.documents.list(actor, applicationId);
  }

  @Get('documents/:documentId')
  @Roles(...allRoles)
  get(@CurrentActor() actor: Actor, @Param('documentId', PositiveIdPipe) id: number) {
    return this.documents.get(actor, id);
  }

  @Post('documents')
  @Roles(Role.Client)
  async create(@CurrentActor() actor: Actor, @Body() body: DocumentInput, @Res({ passthrough: true }) res: Response) {
    const result = await this.documents.create(actor, body);
    res.location('/api/v1/documents/' + result.documentId);
    return result;
  }

  @Patch('documents/:documentId')
  @Roles(Role.Client)
  update(@CurrentActor() actor: Actor, @Param('documentId', PositiveIdPipe) id: number, @Body() input: DocumentPatch) {
    return this.documents.update(actor, id, input);
  }

  @Delete('documents/:documentId')
  @Roles(Role.Client)
  @HttpCode(204)
  remove(@CurrentActor() actor: Actor, @Param('documentId', PositiveIdPipe) id: number) {
    return this.documents.remove(actor, id);
  }
}
