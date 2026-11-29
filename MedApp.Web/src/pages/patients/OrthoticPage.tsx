import {MetadataListItem} from '@astryxdesign/core/MetadataList';
import {useQuery} from '@tanstack/react-query';
import {ApiError} from '../../api/errors';
import {orthoticQuery, orthoticStatusLabel} from '../../api/orthotics';
import {patientQuery} from '../../api/patients';
import {Page} from '../../components/pages/Page';
import {PatientBanner} from '../../components/patients/PatientBanner';
import {AlertMessage} from '../../components/shared/AlertMessage';
import {ViewCard} from '../../components/views/ViewCard';
import {ViewSection} from '../../components/views/ViewSection';
import {formatDate, formatDateTime} from '../../utils/dates';

/**
 * A custom orthotic's details: what it is, when it was made, its status, the team that made it, and who recorded it,
 * under the patient's banner (who it's for: hazards H-01 and H-02). Another team's orthotic is a 404, shown as not
 * found. Opening it is recorded as viewing the patient.
 */
export function OrthoticPage({patientId, orthoticId}: {patientId: string; orthoticId: string}) {
  const {data: orthotic, isPending, error} = useQuery(orthoticQuery(patientId, orthoticId));
  const {data: patient} = useQuery(patientQuery(patientId));
  const isMissing = error instanceof ApiError && error.status === 404;

  return (
    <Page
      title={orthotic?.name ?? 'Custom Orthotic'}
      subtitle={orthotic ? 'Custom orthotic' : undefined}
      backHref={`/patients/${patientId}`}
      backLabel="Back to patient"
      isLoading={isPending}
      loadingMessage="Loading orthotic..."
      banner={patient && <PatientBanner patient={patient} />}
      message={
        isMissing ? (
          <AlertMessage label="Orthotic not found" message="It may be another team's." />
        ) : error ? (
          <AlertMessage label="Orthotic not loaded" />
        ) : undefined
      }>
      {orthotic && (
        <ViewCard showFooter={false}>
          <ViewSection title="Orthotic Details">
            <MetadataListItem label="Name">{orthotic.name}</MetadataListItem>
            <MetadataListItem label="Status">{orthoticStatusLabel(orthotic.status)}</MetadataListItem>
            <MetadataListItem label="Made on">{orthotic.madeOn ? formatDate(orthotic.madeOn) : '—'}</MetadataListItem>
            <MetadataListItem label="Team">{orthotic.teamName}</MetadataListItem>
            <MetadataListItem label="Recorded">
              {`${orthotic.createdAtUtc ? formatDateTime(orthotic.createdAtUtc) : '—'} by ${orthotic.createdByUsername ?? 'unknown'}`}
            </MetadataListItem>
          </ViewSection>
        </ViewCard>
      )}
    </Page>
  );
}
