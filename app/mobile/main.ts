import { createApp } from "vue";
import {
  Empty,
  Cell,
  Steps,
  Step,
  Progress,
  Search,
  Tabbar,
  TabbarItem,
  Icon,
  Button,
  CellGroup,
  Checkbox,
  Field,
  Form,
  NavBar,
  Popup,
  Radio,
  RadioGroup,
  Tab,
  Tabs,
  Uploader,
} from "vant";
import App from "./App.vue";
import "vant/lib/index.css";
import "../shared/style.css";
import "../shared/theme.css";
const app = createApp(App);
for (const component of [
  Empty,
  Cell,
  Steps,
  Step,
  Progress,
  Search,
  Tabbar,
  TabbarItem,
  Icon,
  Button,
  CellGroup,
  Checkbox,
  Field,
  Form,
  NavBar,
  Popup,
  Radio,
  RadioGroup,
  Tab,
  Tabs,
  Uploader,
])
  app.use(component);
app.mount("#app");
