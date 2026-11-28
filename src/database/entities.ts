import {
  Column, Entity, Index, JoinColumn, ManyToOne, OneToOne, PrimaryGeneratedColumn,
} from 'typeorm';

export enum Role {
  Client = 'Client',
  LoanOfficer = 'LoanOfficer',
  CreditAnalyst = 'CreditAnalyst',
  BranchManager = 'BranchManager',
  Administrator = 'Administrator',
}

export const staff = [Role.LoanOfficer, Role.CreditAnalyst, Role.BranchManager, Role.Administrator];

export enum LoanStatus {
  Submitted = 'Submitted',
  UnderReview = 'UnderReview',
  Approved = 'Approved',
  Rejected = 'Rejected',
}

export enum ReviewResult {
  Recommended = 'Recommended',
  NotRecommended = 'NotRecommended',
  NeedsDocuments = 'NeedsDocuments',
}

export enum Decision {
  Approved = 'Approved',
  Rejected = 'Rejected',
}

@Entity('user_accounts')
export class UserAccount {
  @PrimaryGeneratedColumn({ unsigned: true }) userId!: number;
  @Column({ length: 100 }) fullName!: string;
  @Column({ length: 150, unique: true }) email!: string;
  @Column({ length: 255, select: false }) passwordHash!: string;
  @Column({ length: 20 }) phoneNumber!: string;
  @Column({ type: 'enum', enum: Role }) role!: Role;
}

@Entity('loan_applications')
@Index(['clientId', 'applicationDate'])
export class LoanApplication {
  @PrimaryGeneratedColumn({ unsigned: true }) applicationId!: number;
  @Column({ unsigned: true }) clientId!: number;
  @ManyToOne(() => UserAccount, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'clientId' }) client!: UserAccount;
  @Column({ type: 'decimal', precision: 12, scale: 2 }) loanAmount!: number;
  @Column({ length: 255 }) loanPurpose!: string;
  @Column({ unsigned: true }) termMonths!: number;
  @Column({ type: 'datetime', precision: 3 }) applicationDate!: Date;
  @Column({ type: 'enum', enum: LoanStatus, default: LoanStatus.Submitted }) applicationStatus!: LoanStatus;
}

@Entity('documents')
export class LoanDocument {
  @PrimaryGeneratedColumn({ unsigned: true }) documentId!: number;
  @Column({ unsigned: true }) applicationId!: number;
  @ManyToOne(() => LoanApplication, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'applicationId' }) application!: LoanApplication;
  @Column({ length: 50 }) documentType!: string;
  @Column({ length: 255 }) filePath!: string;
  @Column({ type: 'datetime', precision: 3 }) uploadDate!: Date;
}

@Entity('credit_reviews')
export class CreditReview {
  @PrimaryGeneratedColumn({ unsigned: true }) reviewId!: number;
  @Column({ unsigned: true }) applicationId!: number;
  @ManyToOne(() => LoanApplication, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'applicationId' }) application!: LoanApplication;
  @Column({ unsigned: true }) reviewerId!: number;
  @ManyToOne(() => UserAccount, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reviewerId' }) reviewer!: UserAccount;
  @Column({ type: 'enum', enum: ReviewResult }) reviewResult!: ReviewResult;
  @Column({ type: 'datetime', precision: 3 }) reviewDate!: Date;
  @Column({ type: 'varchar', length: 500, nullable: true }) remarks!: string | null;
}

@Entity('approvals')
export class Approval {
  @PrimaryGeneratedColumn({ unsigned: true }) approvalId!: number;
  @Column({ unsigned: true }) applicationId!: number;
  @OneToOne(() => LoanApplication, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'applicationId' }) application!: LoanApplication;
  @Column({ unsigned: true }) managerId!: number;
  @ManyToOne(() => UserAccount, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'managerId' }) manager!: UserAccount;
  @Column({ type: 'enum', enum: Decision }) decision!: Decision;
  @Column({ type: 'datetime', precision: 3 }) decisionDate!: Date;
  @Column({ type: 'varchar', length: 500, nullable: true }) remarks!: string | null;
}

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn({ unsigned: true }) notificationId!: number;
  @Column({ unsigned: true }) applicationId!: number;
  @ManyToOne(() => LoanApplication, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'applicationId' }) application!: LoanApplication;
  @Column({ type: 'enum', enum: ['SMS', 'Email'] }) channel!: 'SMS' | 'Email';
  @Column({ length: 500 }) message!: string;
  @Column({ type: 'enum', enum: ['Pending', 'Sent', 'Failed'], default: 'Pending' })
  deliveryStatus!: 'Pending' | 'Sent' | 'Failed';
  @Column({ type: 'datetime', precision: 3 }) createdAt!: Date;
}

@Entity('audit_logs')
@Index(['userId', 'actionDate'])
export class AuditLog {
  @PrimaryGeneratedColumn({ unsigned: true }) logId!: number;
  @Column({ unsigned: true }) userId!: number;
  @ManyToOne(() => UserAccount, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' }) user!: UserAccount;
  @Column({ length: 255 }) action!: string;
  @Column({ type: 'datetime', precision: 3 }) actionDate!: Date;
}

@Entity('auth_sessions')
@Index(['expiresAt'])
export class AuthSession {
  @PrimaryGeneratedColumn('uuid') sessionId!: string;
  @Column({ unsigned: true }) userId!: number;
  @ManyToOne(() => UserAccount, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' }) user!: UserAccount;
  @Column({ type: 'enum', enum: Role }) role!: Role;
  @Column({ type: 'char', length: 64, unique: true, select: false }) refreshTokenHash!: string;
  @Column({ type: 'datetime', precision: 3 }) expiresAt!: Date;
  @Column({ type: 'datetime', precision: 3, nullable: true }) revokedAt!: Date | null;
}

export const entities = [
  UserAccount, LoanApplication, LoanDocument, CreditReview, Approval, Notification, AuditLog, AuthSession,
];
