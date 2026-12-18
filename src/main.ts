import {boot} from './game'
import {makeUI} from './ui'
import {makeObstacles} from './obstacles'
import {initScores,submitTime} from './scores'
boot(makeUI,makeObstacles,submitTime)
initScores()
