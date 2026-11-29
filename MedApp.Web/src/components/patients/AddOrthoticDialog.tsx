import type {ISODateString} from '@astryxdesign/core/Calendar';
import {DateInput} from '@astryxdesign/core/DateInput';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {VStack} from '@astryxdesign/core/Stack';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useState} from 'react';
import {useAnnounce} from '../../app/announcements';
import {ApiValidationError, fieldStatus, problemMessage, type ValidationErrors} from '../../api/errors';
import {MAX_ORTHOTIC_NAME, ORTHOTIC_STATUSES, orthoticStatusLabel, useRecordOrthotic, type OrthoticStatus} from '../../api/orthotics';
import {todayIso, WEEK_STARTS_ON} from '../../utils/dates';
import {ConfirmDialog} from '../modals/ConfirmDialog';
import {AlertMessage, ValidationAlert} from '../shared/AlertMessage';
import {AppIcon} from '../shared/icons';

/** The fields the API's 400 can name, each shown on its field; anything else goes above them. */
const FIELDS = ['name', 'madeOn', 'status'];

export interface AddOrthoticDialogProps {
  patientId: string;
  onClose: () => void;
}

/**
 * Recording a custom orthotic made for the patient (Add Orthotic), for the recorder's team: what it is, the date it was
 * made (today, or earlier) and its status. MedApp records what the clinician states. A 400 shows on its fields; a 409
 * (a restricted record) in the API's words. Mount it afresh for each opening.
 */
export function AddOrthoticDialog({patientId, onClose}: AddOrthoticDialogProps) {
  const announce = useAnnounce();
  const record = useRecordOrthotic(patientId);
  const [name, setName] = useState('');
  const [madeOn, setMadeOn] = useState<string>(todayIso());
  const [status, setStatus] = useState<string>('BeingMade');
  const [errors, setErrors] = useState<ValidationErrors | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const save = () => {
    setErrors(null);
    setMessage(null);
    record.mutate(
      {name, madeOn, status: status as OrthoticStatus},
      {
        onSuccess: () => {
          announce('Orthotic added');
          onClose();
        },
        onError: (e) => {
          if (e instanceof ApiValidationError) setErrors(e.errors);
          else setMessage(problemMessage(e, 'The orthotic could not be added.'));
        },
      },
    );
  };

  return (
    <ConfirmDialog
      isOpen
      title="Add Orthotic"
      message="A custom orthotic made for this patient by your team."
      icon={AppIcon.Add}
      confirmText="Add Orthotic"
      confirmDisabled={!name.trim() || !madeOn || !status}
      isProcessing={record.isPending}
      onConfirm={save}
      onCancel={onClose}>
      <VStack gap={3} hAlign="stretch">
        {errors && <ValidationAlert errors={errors} fields={FIELDS} />}
        {message && <AlertMessage label="Orthotic not added" message={message} />}
        <TextInput
          label="Name"
          description={`What it is, for example the material and any posting (up to ${MAX_ORTHOTIC_NAME} characters).`}
          value={name}
          onChange={setName}
          isRequired
          isDisabled={record.isPending}
          status={fieldStatus(errors, 'name')}
        />
        <DateInput
          label="Made on"
          value={madeOn as ISODateString}
          onChange={(value) => setMadeOn(value ?? '')}
          max={todayIso() as ISODateString}
          weekStartsOn={WEEK_STARTS_ON}
          isRequired
          isDisabled={record.isPending}
          status={fieldStatus(errors, 'madeOn')}
        />
        <RadioList label="Status" value={status} onChange={setStatus} isRequired status={fieldStatus(errors, 'status')}>
          {ORTHOTIC_STATUSES.map((s) => (
            <RadioListItem key={s} value={s} label={orthoticStatusLabel(s)} />
          ))}
        </RadioList>
      </VStack>
    </ConfirmDialog>
  );
}
