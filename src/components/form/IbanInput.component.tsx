import {MaskitoOptions} from "@maskito/core";
import {useMaskito} from "@maskito/react";
import FormInputComponent, {FormInputComponentProps} from "./FormInput.component";

const ibanMask: MaskitoOptions = {
  mask: [
    ...Array(2).fill(/[A-Z]/),
    ...Array(2).fill(/\d/),
    ' ',
    ...Array(4).fill(/[A-Z0-9]/),
    ' ',
    ...Array(4).fill(/\d/),
    ' ',
    ...Array(4).fill(/\d/),
    ' ',
    ...Array(4).fill(/\d/),
    ' ',
    ...Array(4).fill(/\d/),
    ' ',
    ...Array(4).fill(/\d/),
  ]
}

export function IbanInputForm(props: Omit<FormInputComponentProps, "inputRef">) {
  const maskRef = useMaskito({options: ibanMask})
  return <FormInputComponent {...props} inputRef={maskRef}/>
}
