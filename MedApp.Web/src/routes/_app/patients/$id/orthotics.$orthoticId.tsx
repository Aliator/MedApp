import {createFileRoute} from '@tanstack/react-router';
import {orthoticQuery} from '../../../../api/orthotics';
import {preload} from '../../../../api/preload';
import {patientQuery} from '../../../../api/patients';
import {OrthoticPage} from '../../../../pages/patients/OrthoticPage';

export const Route = createFileRoute('/_app/patients/$id/orthotics/$orthoticId')({
  // The orthotic and its patient (the banner), so the page renders on the server with its details.
  loader: ({context, params}) => preload(context.queryClient, orthoticQuery(params.id, params.orthoticId), patientQuery(params.id)),
  component: function OrthoticRoute() {
    const {id, orthoticId} = Route.useParams();
    return <OrthoticPage patientId={id} orthoticId={orthoticId} />;
  },
});
