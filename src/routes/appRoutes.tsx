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
    state: "registration",
    path: "/registration",
    sidebarProps: {
      displayText: "Registrierung",
      icon: <EditNoteTwoTone />
    },
    child: [
      {
        path: "/registration/register-base",
        element: <RegistrationPage />,
        state: "registration.basedata",
        sidebarProps: {
          displayText: "EEG registrieren",
        },
      },
      {
        path: "/registration/register-ponton",
        element: <RegistrationPontonPage />,
        state: "registration.ponton",
        sidebarProps: {
          displayText: "Ponton Verbindung",
        }
      },
      {
        path: "/registration/accounts",
        element: <RegistrationAccountsPage />,
        state: "registration.accounts",
        sidebarProps: {
          displayText: "EEG Accounts",
        }
      },
    ]
  },
  {
    element: <PortalPageLayout/>,
    state: "portalManager",
    path: "/portal",
    sidebarProps: {
      displayText: "Gemeinschaften",
      icon: <ManageAccountsTwoTone/>
    },
  },
  {
    element: <RawDataDeletePage/>,
    state: "rawDataDelete",
    path: "/rawdata-delete",
    sidebarProps: {
      subheader: "Betrieb",
      displayText: "Energiedaten löschen",
      icon: <DeleteForeverTwoTone/>
    },
  },
  {
    element: <BulkChangePage/>,
    state: "bulkChange",
    path: "/bulk-change",
    sidebarProps: {
      displayText: "Massenänderung",
      icon: <PlaylistAddCheckTwoTone/>
    },
  },
  {
    element: <BankDataPage/>,
    state: "bankData",
    path: "/bankdata",
    sidebarProps: {
      displayText: "Abgleich von RC000000",
      icon: <AccountBalanceTwoTone/>
    },
  }
];

export default appRoutes;