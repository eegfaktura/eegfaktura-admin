import {ListItemButton, ListItemIcon, useTheme} from "@mui/material";
import { NavLink } from "react-router";
import { RouteType } from "../../routes/config";

type Props = {
  item: RouteType;
  // an entry of a submenu: indented below its parent
  nested?: boolean;
};


const SidebarItem = ({ item, nested }: Props) => {
  const theme = useTheme()

  return (
    item.sidebarProps && item.path ? (
      <ListItemButton
        component={NavLink}
        to={item.path}
        sx={{
          "&:hover": {
            backgroundColor: `${theme.palette.primary.main}24`
          },
          // NavLink marks the entry of the open page with the class "active" and aria-current="page"
          "&.active": {
            backgroundColor: `${theme.palette.primary.main}34`
          },
          paddingY: "12px",
          paddingRight: "24px",
          paddingLeft: nested ? "40px" : "24px"
        }}
      >
        <ListItemIcon>
          {item.sidebarProps.icon && item.sidebarProps.icon}
        </ListItemIcon>
        {item.sidebarProps.displayText}
      </ListItemButton>
    ) : null
  );
};

export default SidebarItem;