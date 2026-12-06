import {RouteType} from "./config";
import RegistrationPage from "../pages/registration/Registration.page";
import RegistrationPontonPage from "../pages/registration/RegistrationPonton.page";
import RegistrationAccountsPage from "../pages/registration/RegistrationAccounts.page";
import RegistrationPageLayout from "../pages/registration/RegistrationPageLayout";
import {AccountBalanceTwoTone, DeleteForeverTwoTone, EditNoteTwoTone, ManageAccountsTwoTone, PlaylistAddCheckTwoTone} from "@mui/icons-material";
import PortalPageLayout from "../pages/portal/PortalPageLayout";
import RawDataDeletePage from "../pages/ops/RawDataDeletePage";
import BulkChangePage from "../pages/ops/bulkchange/BulkChangePage";
import BankDataPage from "../pages/ops/bankdata/BankDataPage";

const appRoutes: RouteType[] = [
  {
    element: <RegistrationPageLayout />,
    path: "/registration",
    sidebarProps: {
      displayText: "Registrierung",
      icon: <EditNoteTwoTone />
    },
    child: [
      {
        path: "/registration/register-base",
        element: <RegistrationPage />,
        sidebarProps: {
          displayText: "EEG registrieren",
        },
      },
      {
        path: "/registration/register-ponton",
        element: <RegistrationPontonPage />,
        sidebarProps: {
          displayText: "Ponton Verbindung",
        }
      },
      {
        path: "/registration/accounts",
        element: <RegistrationAccountsPage />,
        sidebarProps: {
          displayText: "EEG Accounts",
        }
      },
    ]
  },
  {
    element: <PortalPageLayout/>,
    path: "/portal",
    sidebarProps: {
      displayText: "Gemeinschaften",
      icon: <ManageAccountsTwoTone/>
    },
  },
  {
    element: <RawDataDeletePage/>,
    path: "/rawdata-delete",
    sidebarProps: {
      subheader: "Betrieb",
      displayText: "Energiedaten löschen",
      icon: <DeleteForeverTwoTone/>
    },
  },
  {
    element: <BulkChangePage/>,
    path: "/bulk-change",
    sidebarProps: {
      displayText: "Massenänderung",
      icon: <PlaylistAddCheckTwoTone/>
    },
  },
  {
    element: <BankDataPage/>,
    path: "/bankdata",
    sidebarProps: {
      displayText: "Abgleich von RC000000",
      icon: <AccountBalanceTwoTone/>
    },
  }
];

export default appRoutes;