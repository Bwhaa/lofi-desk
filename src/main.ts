import './css/app.css';
import './theme';
import './background';
import './clock';
import './rain';
import './timer';
import './tasks';
import './music';
import './youtube';
import './settings';
import { updateStorageNote } from './backup';
import { showInitialSource } from './sources';

// Runs last, once music and youtube have registered their listeners.
showInitialSource();
void updateStorageNote();
