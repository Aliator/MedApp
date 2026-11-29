import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {useQuery} from '@tanstack/react-query';
import {useState} from 'react';
import {orthoticStatusLabel, patientOrthoticsQuery} from '../../api/orthotics';
import {patientQuery, whyCantChange} from '../../api/patients';
import {can, useCurrentUser} from '../../auth/auth';
import {formatDate} from '../../utils/dates';
import {CardSection} from '../views/CardSection';
import {AddOrthoticDialog} from './AddOrthoticDialog';

/**
 * The patient page's Custom Orthotics card: the orthotics the viewer's teams may see (another team's are left out),
 * newest made first, each with a link to its page. Clinicians in a team (WorkPathways) can add one while the record can
 * change. Shows nothing when there's none to show and nothing to add.
 */
export function CustomOrthotics({patientId}: {patientId: string}) {
  const me = useCurrentUser();
  const {data} = useQuery(patientOrthoticsQuery(patientId));
  const {data: patient} = useQuery(patientQuery(patientId));
  const [isAdding, setIsAdding] = useState(false);
  const canAdd = can(me, 'WorkPathways') && (me.teams ?? []).length > 0 && patient !== undefined && whyCantChange(patient) === null;
  const orthotics = data ?? [];
  if (orthotics.length === 0 && !canAdd) return null;
  return (
    <CardSection title="Custom Orthotics">
      <VStack gap={3} hAlign="stretch">
        {orthotics.length === 0 ? (
          <Text type="supporting" color="secondary">
            No custom orthotics recorded.
          </Text>
        ) : (
          <List hasDividers density="compact" edge="flush" aria-label="Custom orthotics">
            {orthotics.map((orthotic) => (
              <ListItem
                key={orthotic.id}
                label={
                  <Text type="body" maxLines={2}>
                    {orthotic.name}
                  </Text>
                }
                description={
                  <Text type="supporting" color="secondary">
                    {`${orthoticStatusLabel(orthotic.status)}, made ${formatDate(orthotic.madeOn ?? '')}`}
                  </Text>
                }
                endContent={
                  <Button
                    label="View"
                    variant="secondary"
                    size="sm"
                    href={`/patients/${patientId}/orthotics/${orthotic.id}`}
                    aria-label={`View ${orthotic.name}`}
                  />
                }
              />
            ))}
          </List>
        )}
        {canAdd && (
          <VStack hAlign="start">
            <Button label="Add Orthotic" variant="secondary" size="sm" onClick={() => setIsAdding(true)} />
          </VStack>
        )}
      </VStack>
      {isAdding && <AddOrthoticDialog patientId={patientId} onClose={() => setIsAdding(false)} />}
    </CardSection>
  );
}
