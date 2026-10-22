// Vite turns these imports into production-safe image URLs.
import wood from '../assets/tree.svg'
import brick from '../assets/brick.svg'
import sheep from '../assets/wool.svg'
import wheat from '../assets/wheat.svg'
import ore from '../assets/ore.svg'
import robber from '../assets/robber.svg'
import settlementRed from '../assets/settlement_red.svg'
import settlementBlue from '../assets/settlement_blue.svg'
import settlementOrange from '../assets/settlement_orange.svg'
import settlementGreen from '../assets/settlement_green.svg'
import cityRed from '../assets/city_red.svg'
import cityBlue from '../assets/city_blue.svg'
import cityOrange from '../assets/city_orange.svg'
import cityGreen from '../assets/city_green.svg'
import roadRed from '../assets/road_red.svg'
import roadBlue from '../assets/road_blue.svg'
import roadOrange from '../assets/road_orange.svg'
import roadGreen from '../assets/road_green.svg'

export const RESOURCE_IMAGES = { wood, brick, sheep, wheat, ore }
export const PIECE_IMAGES = {
  settlement: [settlementRed, settlementBlue, settlementOrange, settlementGreen],
  city: [cityRed, cityBlue, cityOrange, cityGreen],
  road: [roadRed, roadBlue, roadOrange, roadGreen],
}
export const ROBBER_IMAGE = robber
