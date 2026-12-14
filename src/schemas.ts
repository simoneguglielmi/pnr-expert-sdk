import * as v from "valibot";
import { API_SUCCESS_VALUES } from "./config.js";

/*
 * Null policy: the API sends `null` for data a PNR does not contain (e.g. no
 * ticket number yet, unknown aircraft). Lists are parsed as `[]` and
 * descriptive fields as `null`. Only the fields needed to show a flight
 * (flight number, airline, airport codes, times, timezones) and the passenger
 * name stay required: without them the response is unusable.
 */

/** A list the API may send as `null` (or omit) when empty, parsed as `[]`. */
function listOf<TItem extends v.GenericSchema>(item: TItem) {
	return v.nullish(v.array(item), () => []);
}

// Request Schema
export const PnrRequestSchema = v.object({
	pnr: v.pipe(v.string(), v.minLength(1, "PNR cannot be empty")),
});

// Airport Schema
export const AirportSchema = v.object({
	id: v.nullable(v.number()),
	airportName: v.nullable(v.string()),
	cityName: v.nullable(v.string()),
	countryName: v.nullable(v.string()),
	airportCode: v.pipe(
		v.string(),
		v.minLength(3, "Airport code must be 3 characters"),
		v.maxLength(3, "Airport code must be 3 characters"),
	),
	latitude: v.nullable(v.string()),
	longitude: v.nullable(v.string()),
	timezone: v.string(),
	type: v.nullable(v.string()),
	// The API omits the key for some airports: a missing key becomes null
	multi_terminal: v.nullish(v.string(), null),
});

// ISO 8601 datetime in the airport's local time, e.g. 2027-06-03T11:20:00.000+02:00
export const IsoTimestampSchema = v.pipe(
	v.string(),
	v.isoTimestamp("time must be an ISO 8601 timestamp"),
);

// Departure/Arrival Location Schema
export const LocationSchema = v.object({
	...AirportSchema.entries,
	time: IsoTimestampSchema,
	terminal: v.nullable(v.string()),
});

export const ArrivalLocationSchema = v.object({
	...LocationSchema.entries,
	dayOffset: v.nullable(v.number()),
});

// Aircraft Type Schema
export const AircraftTypeSchema = v.object({
	name: v.nullable(v.string()),
	code: v.nullable(v.string()),
});

// Distance Schema
export const DistanceSchema = v.object({
	miles: v.number(),
	km: v.number(),
});

// Flight Duration Schema
export const FlightDurationSchema = v.object({
	years: v.number(),
	months: v.number(),
	days: v.number(),
	hours: v.number(),
	minutes: v.number(),
});

// Transit Time Schema
export const TransitTimeSchema = v.object({
	hours: v.number(),
	minutes: v.number(),
});

// Booking Status Schema
export const StatusSchema = v.object({
	code: v.string(),
	name: v.string(),
});

// Operated By Schema
export const OperatedBySchema = v.object({
	airlineName: v.nullable(v.string()),
	iataCode: v.nullable(
		v.pipe(
			v.string(),
			v.minLength(2, "IATA code must be 2-3 characters"),
			v.maxLength(3, "IATA code must be 2-3 characters"),
		),
	),
	flightNo: v.nullable(v.string()),
});

// Flight Schema
export const FlightSchema = v.object({
	departingFrom: LocationSchema,
	arrivingAt: ArrivalLocationSchema,
	aircraftType: v.nullable(AircraftTypeSchema),
	distance: v.nullable(DistanceSchema),
	flightDuration: v.nullable(FlightDurationSchema),
	status: v.nullable(StatusSchema),
	operatedBy: v.nullable(OperatedBySchema),
	techStop: v.nullable(v.string()),
	airlineLocator: v.nullable(v.string()),
	carbonEmissions: v.nullable(v.number()),
	paxNo: v.nullable(v.number()),
	bookingClass: v.nullable(v.string()),
	flightNumber: v.string(),
	airlineLogo: v.nullable(v.string()),
	iataCode: v.pipe(
		v.string(),
		v.minLength(2, "IATA code must be 2-3 characters"),
		v.maxLength(3, "IATA code must be 2-3 characters"),
	),
	airlineName: v.string(),
	cabin: v.nullable(v.string()),
	transitTime: v.nullable(TransitTimeSchema),
});

// Seat Assignment Schema
export const SeatSchema = v.object({
	segment: v.string(),
	seat: v.string(),
});

// Passenger Schema
export const PassengerSchema = v.object({
	name: v.string(),
	type: v.nullable(v.string()),
	dob: v.nullable(v.string()),
	ticketNo: v.nullable(v.string()),
	seatNumbers: listOf(SeatSchema),
});

// API `success` string ("true", " Authorized "…) normalized to a boolean
export const SuccessFlagSchema = v.pipe(
	v.string(),
	v.trim(),
	v.toLowerCase(),
	v.transform((value) => API_SUCCESS_VALUES.has(value)),
);

// Success Response Schema
export const PnrResponseSchema = v.object({
	success: SuccessFlagSchema,
	data: v.object({
		flights: listOf(FlightSchema),
		passengers: listOf(PassengerSchema),
	}),
	remaining: v.number(),
});

// Error Response Schema
export const PnrErrorResponseSchema = v.object({
	error: v.string(),
	// Optional detail, e.g. the serialized jsonwebtoken error for a wrong token
	errorMessage: v.optional(v.string()),
});
