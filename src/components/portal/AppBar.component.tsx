import {FC} from "react"
import {AppBar, Box, Toolbar, Typography} from "@mui/material"
import {useParticipantContext} from "./context/participant.context";
import {SearchInputComponent} from "./components/SearchInput.component";

export const SearchBarComponent: FC = () => {

  const {setSearchItem} = useParticipantContext()

  return (
    <Box sx={{ flexGrow: 1 }}>
      <AppBar position="static">
        <Toolbar>
          <Typography
            variant="h6"
            noWrap
            component="div"
            sx={{ display: { xs: 'none', sm: 'block' } }}
          >
            Mitglieder
          </Typography>
          <SearchInputComponent setSearchItem={setSearchItem} label="Mitglieder suchen" sx={{flexGrow: 1}} />
        </Toolbar>
      </AppBar>
    </Box>
  )
}
