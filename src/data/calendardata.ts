// import { CalendarEvent } from "../types/calendar"

// export let events: CalendarEvent[] = [
//   {
//     id: 1,
//     title: "College Meeting",
//     date: "2026-07-25",
//     time: "10:00",
//     description: "Team discussion",
//     source: "user"
//   },
//   {
//     id: 2,
//     title: "Finish Runa UI",
//     date: "2026-07-28",
//     time: "20:00",
//     description: "Complete calendar page",
//     source: "runa"
//   }
// ]

// //read
// export function getEvents() {
//   return events
// }

// //create
// export function addEvent(
//   event: Omit<CalendarEvent, "id">
// ) {

//   const newEvent = {
//     ...event,
//     id: Date.now()
//   }

//   events.push(newEvent)

//   return newEvent
// }

// //update
// export function updateEvent(
//   id:number,
//   data:Partial<CalendarEvent>
// ){

//   const event = events.find(
//     e => e.id === id
//   )

//   if(event){
//     Object.assign(event,data)
//   }

//   return event
// }

// //delete
// export function deleteEvent(id:number){

//   events = events.filter(
//     e => e.id !== id
//   )

// }