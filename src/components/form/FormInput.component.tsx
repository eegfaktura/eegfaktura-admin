import React, {FC, Ref} from "react";
import {Control, Controller} from "react-hook-form";
import {FormControl, FormHelperText, InputLabel, OutlinedInput} from "@mui/material";


export interface FormInputComponentProps {
  control: Control<any, any>;
  rules?: object,
  label: string;
  name: string;
  placeholder?: string;
  type?: string;
  size?: 'small' | 'medium' | undefined;
  disabled?: boolean
  // e.g. the ref of an input mask
  inputRef?: Ref<unknown>
}

const FormInputComponent: FC<FormInputComponentProps> = ({control, rules, label, name, disabled, inputRef, ...rest}) => {
  return (
    <FormControl>
      <InputLabel htmlFor={"component-outlined-" + name}>{label}</InputLabel>
      <Controller
        name={name}
        control={control}
        rules={disabled ? undefined : rules}
        render={({
                   field: {onChange, value},
                   fieldState: {error},
                   formState,
                 }) => (
          <>
            <OutlinedInput
              id={"component-outlined-" + name}
              error={!!error}
              onChange={onChange}
              value={value}
              fullWidth
              label={label}
              disabled={disabled}
              ref={inputRef}
              {...rest}
            />
            {!!error && (
              <FormHelperText error id="accountId-error">
                {error.message}
              </FormHelperText>
            )}
          </>
        )}
      />
    </FormControl>
  )
}

export default FormInputComponent;