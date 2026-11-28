import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength,
  Min, Validate, ValidateIf, ValidatorConstraint, ValidatorConstraintInterface,
} from 'class-validator';
import { Decision, LoanStatus, ReviewResult } from '../database/entities';

const maxId = 4294967295;

function Trim() {
  return Transform(({ value }) => typeof value === 'string' ? value.trim() : value);
}

@Injectable()
export class PositiveIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = Number(value);
    if (!/^\d+$/.test(value) || !Number.isInteger(id) || id < 1 || id > maxId) {
      throw new BadRequestException('ID must be a positive 32-bit integer.');
    }
    return id;
  }
}

@ValidatorConstraint({ name: 'currencyScale' })
class CurrencyScale implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'number' && Number.isFinite(value) && Math.round(value * 100) / 100 === value;
  }

  defaultMessage(): string {
    return 'loanAmount must have at most two decimal places.';
  }
}

export class LoanInput {
  @IsNumber()
  @Validate(CurrencyScale)
  @Min(0.01)
  @Max(9999999999.99)
  loanAmount!: number;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  loanPurpose!: string;

  @IsInt()
  @Min(1)
  @Max(maxId)
  termMonths!: number;
}

export class LoanPatch extends LoanInput {
  @ValidateIf((_, value) => value !== undefined)
  declare loanAmount: number;

  @ValidateIf((_, value) => value !== undefined)
  declare loanPurpose: string;

  @ValidateIf((_, value) => value !== undefined)
  declare termMonths: number;
}

export class PagingQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(maxId)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;
}

export class LoanQuery extends PagingQuery {
  @IsOptional()
  @IsEnum(LoanStatus)
  applicationStatus?: LoanStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(maxId)
  clientId?: number;

  @IsIn(['applicationDate', '-applicationDate'])
  sort: 'applicationDate' | '-applicationDate' = '-applicationDate';
}

export class AuditQuery extends PagingQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(maxId)
  userId?: number;

  @IsIn(['actionDate', '-actionDate'])
  sort: 'actionDate' | '-actionDate' = '-actionDate';
}

export class ApplicationQuery {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(maxId)
  applicationId!: number;
}

export class DocumentPatch {
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  documentType!: string;
}

export class DocumentInput extends DocumentPatch {
  @IsInt()
  @Min(1)
  @Max(maxId)
  applicationId!: number;

  @IsString()
  @MaxLength(255)
  filePath!: string;
}

class WorkflowInput {
  @IsInt()
  @Min(1)
  @Max(maxId)
  applicationId!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  remarks?: string | null;
}

export class ReviewInput extends WorkflowInput {
  @IsEnum(ReviewResult)
  reviewResult!: ReviewResult;
}

export class ApprovalInput extends WorkflowInput {
  @IsEnum(Decision)
  decision!: Decision;
}
