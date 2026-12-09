import type { CustomSelectProps } from "@canonical/react-components";
import { CustomSelect } from "@canonical/react-components";
import type { FormikProps, FormikValues } from "formik";
import { getFormikError } from "@/utils/formikErrors";
import styles from "./SearchableSelect.module.scss";

// limit `name` to a key corresponding to a formik field of type string
type StringFieldName<Values> = {
  [Key in keyof Values]-?: Values[Key] extends string ? Key : never;
}[keyof Values] &
  string;

type SearchableSelectProps<Values extends FormikValues> = Omit<
  CustomSelectProps,
  "name" | "value" | "onChange" | "searchable" | "onSearch"
> & {
  readonly formik: FormikProps<Values>;
  readonly name: StringFieldName<Values>;
  readonly onValueChange?: (value: string) => void | Promise<void>;
};

const SearchableSelect = <Values extends FormikValues>({
  formik,
  name,
  onValueChange,
  error,
  ...props
}: SearchableSelectProps<Values>) => {
  const value = formik.values[name];

  const handleChange = (selectedValue: string): void => {
    void formik.setFieldValue(name, selectedValue).then(() => {
      void formik.setFieldTouched(name, true, false);
      void onValueChange?.(selectedValue);
    });
  };

  return (
    <CustomSelect
      {...props}
      name={name}
      value={value}
      error={error ?? getFormikError(formik, name)}
      onChange={handleChange}
      searchable="auto"
      dropdownClassName={styles.dropdown}
    />
  );
};

export default SearchableSelect;
