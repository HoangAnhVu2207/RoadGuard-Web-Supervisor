import {type Handover, writeCommand} from '../Project/Project.api';
import {ApiError, request} from '../core/http';
import {projectRoot} from '../core/schedule';

export type CoverageScope = {
  obligationId:string; roadSectionId:string; locationVersion:string; from:number; to:number;
  offsetFrom:number; offsetTo:number; scopeHash:string; packageName?:string|null; defectTypeCode?:string|null;
};
export type CoverageSource = {
  kind:string; id:string; fileId:string; version:string; from?:string|null; to?:string|null; provenance:string;
  warranty?:{roadSectionId?:string|null; handoverDocumentId?:string|null; status:string}|null;
};
type CoverageBasis = 'WARRANTY'|'MAINTENANCE_BASIS';
export type CoverageProvenance = 'TEST_ONLY'|'REAL_SOURCE';
type CoverageFacts = {
  scopeObligationId:string; handoverDocumentId:string; handoverVersion:string; sourceKind:CoverageBasis;
  sourceId:string; sourceVersion:string; applicableFromUtc:string; applicableToUtc:string;
  provenance:CoverageProvenance; reason:string; supersedesId?:string|null;
};
export type CoverageInput = CoverageFacts & {expectedScopeHash:string};
export type CoverageMapping = CoverageFacts & {
  id:string; projectId:string; locationVersion:string; handoverFileId:string; coverageFileId:string;
  confirmedAtUtc:string; actorDisplay?:string|null;
};
export type CoverageRead = {projectId:string; version:string; scopes:CoverageScope[]; sources:CoverageSource[]; history:CoverageMapping[]};
export type HandoverDocument = Handover & {version:string; isMapped:boolean; canAttachFile:boolean};
type HandoverRead = {projectId:string; items:HandoverDocument[]};

export type HandoverTarget = {handoverDocumentId:string}|{documentNo:string; handoverDate:string};

const coveragePath = (project:string) => projectRoot(project)+'/road-coverage';
const handoverPath = (project:string) => projectRoot(project)+'/handover-documents';

export async function roadCoverage(project:string, signal:AbortSignal) {
  const data = await request<CoverageRead>(coveragePath(project), {signal});
  if (data.projectId!==project || !/^[a-f0-9]{64}$/.test(data.version) ||
      !Array.isArray(data.scopes) || !Array.isArray(data.sources) || !Array.isArray(data.history)) {
    throw Error('Chưa đọc được phạm vi đúng dự án và phiên bản.');
  }
  return data;
}

export async function coverageDocuments(project:string, signal:AbortSignal) {
  const data = await request<HandoverRead>(handoverPath(project), {signal});
  if (data.projectId!==project || !Array.isArray(data.items)) throw Error('Chưa đọc được hồ sơ bàn giao đúng dự án.');
  return data;
}

async function coverageWrite(path:string, input:unknown, key:string, signal:AbortSignal, version:string) {
  try {
    return await writeCommand<CoverageRead>(path,input,key,signal,version);
  } catch (error) {
    if (error instanceof ApiError && ['scope_stale','coverage_source_stale','handover_document_exists',
      'handover_document_already_linked','coverage_supersession_conflict'].includes(error.code ?? '')) {
      throw new ApiError(412,error.code,error.correlation);
    }
    throw error;
  }
}

export const attachHandover = (project:string, input:HandoverTarget & {fileId:string}, key:string, signal:AbortSignal, version:string) =>
  coverageWrite(handoverPath(project), input, key, signal, version);

export const confirmCoverage = (project:string, input:CoverageInput, key:string, signal:AbortSignal, version:string) =>
  coverageWrite(coveragePath(project), input, key, signal, version);

export function matchesCoverage(row:CoverageMapping, input:CoverageInput, project:string) {
  return row.projectId===project && row.scopeObligationId===input.scopeObligationId &&
    row.handoverDocumentId===input.handoverDocumentId && row.handoverVersion===input.handoverVersion &&
    row.sourceKind===input.sourceKind && row.sourceId===input.sourceId && row.sourceVersion===input.sourceVersion &&
    row.provenance===input.provenance && row.reason===input.reason && (row.supersedesId ?? null)===(input.supersedesId ?? null) &&
    Date.parse(row.applicableFromUtc)===Date.parse(input.applicableFromUtc) &&
    Date.parse(row.applicableToUtc)===Date.parse(input.applicableToUtc);
}
