import {createTheme, ThemeOptions} from "@mui/material";
import {deDE} from "@mui/material/locale";
import {deDE as dataGridDeDE} from "@mui/x-data-grid";

const themeOptions: ThemeOptions = {
  palette: {
    primary: {
      main: '#2B6860',
      light: '#88dcb6',
      contrastText: '#fff',
    },
    secondary: {
      main: '#dc631e',
    },
    background: {
      default: '#EAE7D9',
      paper: '#f9f7ec',
    },
  },
};
// German texts of the MUI components and of the DataGrid (pagination, filter, column menu)
export const theme = createTheme(themeOptions, deDE, dataGridDeDE)
