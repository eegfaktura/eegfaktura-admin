import {useEffect} from "react";
import {Control, useWatch, UseFormSetValue} from "react-hook-form";

// The tenant of a form follows the RC number typed in the same form.
export const useTenantFromRcNumber = (control: Control<any, any>, setValue: UseFormSetValue<any>) => {
  const rcNumber = useWatch({control, name: "rcNumber"})
  useEffect(() => {
    setValue("tenant", rcNumber)
  }, [rcNumber, setValue]);
}
