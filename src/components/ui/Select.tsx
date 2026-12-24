import * as React from 'react';
import { VelumSelect, type VelumSelectOption, type VelumSelectProps } from '../VelumSelect';
import { useFieldContext } from './Field';

export { VelumSelect, type VelumSelectOption, type VelumSelectProps };

export function Select({
  id,
  ariaDescribedBy,
  ariaInvalid,
  ...props
}: VelumSelectProps) {
  const field = useFieldContext();
  return (
    <VelumSelect
      id={id ?? field?.inputId}
      ariaDescribedBy={ariaDescribedBy ?? field?.describedBy}
      ariaInvalid={ariaInvalid ?? field?.invalid}
      {...props}
    />
  );
}
