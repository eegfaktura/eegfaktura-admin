import {FC} from "react";
import {Control, Controller} from "react-hook-form";
import {DatePicker} from "@mui/x-date-pickers";
import moment from "moment";

// A required day of the form: epoch ms of the day picked, empty is null.
const DayPickerField: FC<{control: Control<any, any>, name: string, label: string}> = ({control, name, label}) => (
  <Controller
    rules={{ required: true }}
    control={control}
    name={name}
    render={({ field }) => (<DatePicker
      label={label}
      format="DD.MM.YYYY"
      value={field.value ? moment(field.value) : null}
      onChange={(newValue) => field.onChange(newValue?.isValid() ? newValue.valueOf() : null)}
      slotProps={{textField: {id: "date", size: "small", required: true, sx: {width: 220}}}}
    />)}
  />
)

export default DayPickerField;
